import {
    existsSync,
    lstatSync,
    readFileSync,
    readdirSync,
    realpathSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { parse } from "smol-toml";
import { customMcp } from "./config.mjs";
import { readConfig } from "./files.mjs";
import { clients, dotagentsConfig, isCustomMcp } from "./manifest.mjs";
// These structured checks come from the pinned dotagents version in package.json.
import { runDoctor } from "@sentry/dotagents/dist/cli/commands/doctor.js";
import { resolveScope } from "@sentry/dotagents/dist/scope.js";

/** Compare TOML and JSON data without treating parser object prototypes as drift. */
const same = (left, right) =>
    isDeepStrictEqual(
        JSON.parse(JSON.stringify(left)),
        JSON.parse(JSON.stringify(right)),
    );

/** Verify what this repository adds on top of dotagents, from already-loaded state. */
export function inventoryChecks(
    manifest,
    { generated, mcp },
    environment = process.env,
) {
    const checks = [];
    const add = (name, problems, success) =>
        checks.push({
            name,
            status: problems.length ? "error" : "ok",
            message: problems.length ? problems.join(" ") : success,
        });
    add(
        "source inventory",
        same(generated, dotagentsConfig(manifest))
            ? []
            : [
                  "Generated agents.toml differs from the source inventory; run make agents-install.",
              ],
        "Generated manifest matches the source inventory.",
    );
    for (const agent of clients.filter((client) => manifest.agents.includes(client))) {
        const servers =
            mcp[agent]?.[agent === "claude" ? "mcpServers" : "mcp_servers"] ?? {};
        let expected;
        try {
            expected = customMcp(manifest, agent, environment);
        } catch (error) {
            add(`${agent} custom MCP`, [`${agent}: ${error.message}`], "");
            continue;
        }
        const issues = (manifest.mcp ?? []).filter(isCustomMcp).flatMap(({ name }) => {
            if (!expected[name]) {
                return name in servers
                    ? [
                          `${agent}: ${name} should not be configured; run make agents-install.`,
                      ]
                    : [];
            }
            return same(servers[name], expected[name])
                ? []
                : [`${agent}: ${name} is missing or stale; run make agents-install.`];
        });
        add(
            `${agent} custom MCP`,
            issues,
            `${agent} custom MCP servers are configured.`,
        );
    }
    return checks;
}

// Resources each client ships or adds itself; these are never drift.
const builtIn = {
    claudeMarketplaces: ["claude-plugins-official"],
    codexMarketplaces: [
        "openai-api-curated",
        "openai-bundled",
        "openai-primary-runtime",
    ],
    codexPluginMarketplaces: ["openai-bundled", "openai-primary-runtime"],
    codexMcp: ["cua_repl"], // Added by the ChatGPT desktop app.
};

/** Find agent resources installed outside this tooling; project-level ones are informational. */
export function driftChecks(manifest, state) {
    const checks = [];
    const add = (category, found) =>
        checks.push({
            name: `unmanaged ${category}`,
            status: found.length ? "error" : "ok",
            message: found.length
                ? `Unmanaged ${category}: ${found.join(", ")}.`
                : `No unmanaged ${category}.`,
        });
    const byClient = (lists) =>
        Object.entries(lists).flatMap(([agent, names]) =>
            names.length ? [`${agent}: ${names.join(", ")}`] : [],
        );
    const locked = new Set(state.lockedSkills);
    add("skills", [
        ...state.skills.agents
            .filter((name) => !locked.has(name))
            .map((name) => `~/.agents/skills/${name}`),
        ...state.skills.codex
            .filter((name) => name !== ".system")
            .map((name) => `~/.codex/skills/${name}`),
    ]);
    const subagents = new Set((manifest.subagents ?? []).map((agent) => agent.name));
    add(
        "subagents",
        Object.entries(state.subagents).flatMap(([home, files]) =>
            files
                .filter((file) => !subagents.has(file.replace(/\.[^.]+$/, "")))
                .map((file) => `~/.${home}/agents/${file}`),
        ),
    );
    const servers = new Set((manifest.mcp ?? []).map((server) => server.name));
    add(
        "MCP servers",
        byClient({
            claude: Object.keys(state.claude.mcpServers ?? {}).filter(
                (name) => !servers.has(name),
            ),
            codex: Object.keys(state.codex.mcp_servers ?? {}).filter(
                (name) => !servers.has(name) && !builtIn.codexMcp.includes(name),
            ),
        }),
    );
    const plugins = (manifest.plugins ?? []).map((plugin) => plugin.name);
    const projectPlugins = Object.entries(state.claudePlugins).filter(([, entries]) =>
        entries.every((entry) => entry.scope === "project"),
    );
    add(
        "plugins",
        byClient({
            claude: Object.keys(state.claudePlugins).filter(
                (id) =>
                    !plugins.includes(id.replace(/@dotagents$/, "")) &&
                    !projectPlugins.some(([project]) => project === id),
            ),
            codex: Object.keys(state.codex.plugins ?? {}).filter((id) => {
                const [name, marketplace] = id.split("@");
                if (builtIn.codexPluginMarketplaces.includes(marketplace)) return false;
                return !(marketplace === "dotagents-local" && plugins.includes(name));
            }),
        }),
    );
    const projectMarketplaces = projectPlugins.map(([id]) => id.split("@")[1]);
    add(
        "marketplaces",
        byClient({
            claude: state.claudeMarketplaces.filter(
                (name) =>
                    !builtIn.claudeMarketplaces.includes(name) &&
                    !projectMarketplaces.includes(name) &&
                    !(name === "dotagents" && plugins.length),
            ),
            codex: Object.keys(state.codex.marketplaces ?? {}).filter(
                (name) => !builtIn.codexMarketplaces.includes(name),
            ),
        }),
    );
    for (const [path, target] of Object.entries(state.instructions)) {
        checks.push(
            target === state.instructionsSource
                ? {
                      name: "instructions",
                      status: "ok",
                      message: `${path} links to ai/global/AGENTS.md.`,
                  }
                : {
                      name: "instructions",
                      status: "error",
                      message: `${path} does not link to ai/global/AGENTS.md.`,
                  },
        );
    }
    const info = (name, items) => {
        if (items.length)
            checks.push({
                name,
                status: "info",
                message: `${name}: ${items.join("; ")}.`,
            });
    };
    info(
        "Project plugins",
        projectPlugins.map(
            ([id, entries]) =>
                `${id} (${entries.map((entry) => entry.projectPath).join(", ")})`,
        ),
    );
    info(
        "Project MCP servers",
        Object.entries(state.claude.projects ?? {})
            .filter(([, project]) => Object.keys(project.mcpServers ?? {}).length)
            .map(
                ([path, project]) =>
                    `${path}: ${Object.keys(project.mcpServers).join(", ")}`,
            ),
    );
    return checks;
}

/** Report every finding; any warning or error fails, while information never does. */
export function reportChecks(checks, report = console.log) {
    for (const check of checks) {
        const icon = { ok: "✓", warn: "!", error: "✗", info: "i" }[check.status] ?? "?";
        report(`  ${icon} ${check.message}`);
    }
    const failed = checks.some((check) => !["ok", "info"].includes(check.status));
    if (!failed) report("\nInstallation checks passed.");
    return failed ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const scope = resolveScope("user");
    const { checks } = await runDoctor({ scope, fix: false });
    if (existsSync(scope.configPath)) {
        const root = dirname(dirname(fileURLToPath(import.meta.url)));
        const manifest = parse(readFileSync(join(root, "agents/agents.toml"), "utf8"));
        const home = homedir();
        const tilde = (path) => path.replace(home, "~");
        const list = (path) =>
            existsSync(path)
                ? readdirSync(path).filter((name) => !name.startsWith("."))
                : [];
        const claude = readConfig(join(home, ".claude.json"));
        const codex = readConfig(join(home, ".codex/config.toml"), parse);
        const linked = (path) =>
            lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()
                ? realpathSync(path)
                : null;
        checks.push(
            ...inventoryChecks(manifest, {
                generated: readConfig(scope.configPath, parse),
                mcp: { claude, codex },
            }),
            ...driftChecks(manifest, {
                lockedSkills: Object.keys(
                    readConfig(join(scope.root, "agents.lock"), parse).skills ?? {},
                ),
                skills: {
                    agents: list(join(scope.root, "skills")),
                    codex: existsSync(join(home, ".codex/skills"))
                        ? readdirSync(join(home, ".codex/skills"))
                        : [],
                },
                subagents: Object.fromEntries(
                    ["claude", "codex", "agents"].map((dir) => [
                        dir,
                        list(join(home, `.${dir}/agents`)),
                    ]),
                ),
                claude: {
                    ...claude,
                    projects: Object.fromEntries(
                        Object.entries(claude.projects ?? {}).map(([path, project]) => [
                            tilde(path),
                            project,
                        ]),
                    ),
                },
                codex,
                claudePlugins: Object.fromEntries(
                    Object.entries(
                        readConfig(join(home, ".claude/plugins/installed_plugins.json"))
                            .plugins ?? {},
                    ).map(([id, entries]) => [
                        id,
                        entries.map((entry) => ({
                            ...entry,
                            projectPath: tilde(entry.projectPath ?? ""),
                        })),
                    ]),
                ),
                claudeMarketplaces: Object.keys(
                    readConfig(join(home, ".claude/plugins/known_marketplaces.json")),
                ),
                instructions: Object.fromEntries(
                    [
                        ["claude", ".claude/CLAUDE.md"],
                        ["codex", ".codex/AGENTS.md"],
                    ]
                        .filter(([agent]) => manifest.agents.includes(agent))
                        .map(([, path]) => [`~/${path}`, linked(join(home, path))]),
                ),
                instructionsSource: realpathSync(join(root, "global/AGENTS.md")),
            }),
        );
    }
    process.exitCode = reportChecks(checks);
}
