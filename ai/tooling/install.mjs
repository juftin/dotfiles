import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse, stringify } from "smol-toml";
import { applyCustomMcp, customMcp, mergeSettings } from "./config.mjs";
import { clients, dotagentsConfig } from "./manifest.mjs";
import { readConfig, saveConfig } from "./files.mjs";

const toolingRoot = dirname(fileURLToPath(import.meta.url));
const root = dirname(toolingRoot);
const userHome = homedir();
const agentsDir = join(userHome, ".agents");
const manifest = parse(readFileSync(join(root, "agents/agents.toml"), "utf8"));
const active = clients.filter((agent) => manifest.agents.includes(agent));
const paths = {
    claude: {
        settings: join(userHome, ".claude/settings.json"),
        mcp: join(userHome, ".claude.json"),
        preferences: join(root, "claude/settings.json"),
    },
    codex: {
        settings: join(userHome, ".codex/config.toml"),
        mcp: join(userHome, ".codex/config.toml"),
        preferences: join(root, "codex/config.toml"),
    },
};
const format = (path) =>
    path.endsWith(".toml")
        ? [parse, stringify]
        : [JSON.parse, (value) => JSON.stringify(value, null, 4) + "\n"];

/** Read, transform, and save one client file in its native format. */
function update(path, transform) {
    const [read, write] = format(path);
    saveConfig(path, write(transform(readConfig(path, read))));
}

// Resolve OAuth variables before changing any files.
for (const agent of active) customMcp(manifest, agent);

saveConfig(join(agentsDir, "agents.toml"), stringify(dotagentsConfig(manifest)));

// Preferences merge into machine-local files, so project trust never reaches Git.
for (const agent of active) {
    const { preferences, settings } = paths[agent];
    const portable = readConfig(preferences, format(preferences)[0]);
    update(settings, (current) => mergeSettings(current, portable));
}

const cli = join(toolingRoot, "node_modules/@sentry/dotagents/dist/cli/index.js");
execFileSync(process.execPath, [cli, "--global", "install"], { stdio: "inherit" });

for (const agent of active) {
    update(paths[agent].mcp, (current) => applyCustomMcp(current, manifest, agent));
}

console.log(`Agent files installed for ${manifest.agents.join(", ")}.`);
