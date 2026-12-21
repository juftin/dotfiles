import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { driftChecks, inventoryChecks, reportChecks } from "./check.mjs";
import { customMcp } from "./config.mjs";
import { dotagentsConfig } from "./manifest.mjs";

test("passing checks are reported and any warning or error fails", () => {
    const output = [];
    const ok = { name: "skills", status: "ok", message: "Skills installed." };
    assert.equal(
        reportChecks([ok], (line) => output.push(line)),
        0,
    );
    assert.deepEqual(output, [
        "  ✓ Skills installed.",
        "\nInstallation checks passed.",
    ]);
    for (const status of ["warn", "error"]) {
        assert.equal(
            reportChecks(
                [ok, { name: "drift", status, message: "Needs repair." }],
                () => {},
            ),
            1,
            status,
        );
    }
});

const manifest = {
    version: 1,
    agents: ["claude", "codex"],
    skills: [],
    mcp: [
        {
            name: "service",
            url: "https://synthetic.test/mcp",
            targets: ["claude"],
        },
    ],
};

/** Build a healthy installation state that individual tests can break. */
function healthy() {
    return {
        generated: dotagentsConfig(manifest),
        mcp: {
            claude: { mcpServers: customMcp(manifest, "claude") },
            codex: { mcp_servers: {} },
        },
    };
}

const failures = (state) =>
    inventoryChecks(manifest, state).filter((check) => check.status !== "ok");

test("a complete installation passes", () => {
    assert.deepEqual(failures(healthy()), []);
});

test("manifest drift and stale custom MCP servers fail", () => {
    const drift = healthy();
    drift.generated = { ...drift.generated, skills: [{ name: "extra" }] };
    assert.match(failures(drift)[0].message, /differs from the source inventory/);

    const stale = healthy();
    stale.mcp.claude.mcpServers.service.url = "https://synthetic.test/old";
    stale.mcp.codex.mcp_servers.service = { url: "https://synthetic.test/mcp" };
    assert.deepEqual(
        failures(stale).map((check) => check.message),
        [
            "claude: service is missing or stale; run make agents-install.",
            "codex: service should not be configured; run make agents-install.",
        ],
    );
});

test("missing OAuth variables fail the check without throwing", () => {
    const placeholders = {
        ...manifest,
        mcp: [
            {
                name: "oauth",
                url: "https://synthetic.test/oauth",
                targets: ["claude"],
                oauth: { claude: { clientId: "${SYNTHETIC_CLIENT}" } },
            },
        ],
    };
    const state = { ...healthy(), generated: dotagentsConfig(placeholders) };
    assert.deepEqual(
        inventoryChecks(placeholders, state, {})
            .filter((check) => check.status !== "ok")
            .map((check) => check.message),
        ["claude: Set SYNTHETIC_CLIENT before installing MCP servers."],
    );
});

test("the check command fails when the global manifest is missing", () => {
    const directory = mkdtempSync(join(tmpdir(), "dotfiles-check-"));
    try {
        const result = spawnSync(
            process.execPath,
            [new URL("./check.mjs", import.meta.url).pathname],
            {
                env: { ...process.env, DOTAGENTS_HOME: directory },
                encoding: "utf8",
            },
        );
        assert.ifError(result.error);
        assert.equal(result.status, 1);
        assert.match(result.stdout, /agents\.toml not found/);
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
});

const driftManifest = {
    version: 1,
    agents: ["claude", "codex"],
    skills: [{ name: "declared", source: "synthetic/skills" }],
    mcp: [{ name: "portable", url: "https://synthetic.test/mcp" }],
};

/** Build a machine with only declared and built-in resources. */
function clean() {
    return {
        lockedSkills: ["declared", "wildcard-skill"],
        skills: { agents: ["declared", "wildcard-skill"], codex: [".system"] },
        subagents: { claude: [], codex: [], agents: [] },
        claude: { mcpServers: { portable: {} }, projects: {} },
        codex: {
            mcp_servers: { portable: {}, cua_repl: {} },
            plugins: { "pdf@openai-primary-runtime": { enabled: true } },
            marketplaces: { "openai-bundled": {}, "openai-primary-runtime": {} },
        },
        claudePlugins: {},
        claudeMarketplaces: ["claude-plugins-official"],
        instructions: { "~/.claude/CLAUDE.md": "/repo/AGENTS.md" },
        instructionsSource: "/repo/AGENTS.md",
    };
}

const byStatus = (checks, status) =>
    checks.filter((check) => check.status === status).map((check) => check.message);

test("a machine with only declared and built-in resources has no drift", () => {
    assert.deepEqual(byStatus(driftChecks(driftManifest, clean()), "error"), []);
});

test("unmanaged user-level resources are drift", () => {
    const state = clean();
    state.skills.agents.push("hand-installed");
    state.skills.codex.push("codex-only");
    state.subagents.claude.push("reviewer.md");
    state.claude.mcpServers.extra = {};
    state.codex.mcp_servers.other = {};
    state.codex.plugins["tool@custom-market"] = { enabled: false };
    state.codex.marketplaces["custom-market"] = {};
    state.claudePlugins["helper@market"] = [{ scope: "user" }];
    state.claudeMarketplaces.push("market");
    state.instructions["~/.claude/CLAUDE.md"] = null;
    assert.deepEqual(byStatus(driftChecks(driftManifest, state), "error"), [
        "Unmanaged skills: ~/.agents/skills/hand-installed, ~/.codex/skills/codex-only.",
        "Unmanaged subagents: ~/.claude/agents/reviewer.md.",
        "Unmanaged MCP servers: claude: extra, codex: other.",
        "Unmanaged plugins: claude: helper@market, codex: tool@custom-market.",
        "Unmanaged marketplaces: claude: market, codex: custom-market.",
        "~/.claude/CLAUDE.md does not link to ai/global/AGENTS.md.",
    ]);
});

test("project-level resources are listed without failing", () => {
    const state = clean();
    state.claudePlugins["dbt@dbt-market"] = [{ scope: "project", projectPath: "/p/a" }];
    state.claudeMarketplaces.push("dbt-market");
    state.claude.projects = {
        "/p/b": { mcpServers: { tracker: {}, portable: {} } },
        "/p/c": { mcpServers: { other: {} } },
    };
    const checks = driftChecks(driftManifest, state);
    assert.deepEqual(byStatus(checks, "error"), []);
    assert.deepEqual(byStatus(checks, "info"), [
        "Project plugins: dbt@dbt-market (/p/a).",
        "Project MCP servers: /p/b: tracker, portable; /p/c: other.",
    ]);
    assert.equal(
        reportChecks(checks, () => {}),
        0,
    );
});
