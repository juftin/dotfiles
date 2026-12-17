import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parse } from "smol-toml";
import { dotagentsConfig, isCustomMcp } from "./manifest.mjs";

const manifest = {
    version: 1,
    agents: ["claude", "codex"],
    skills: [{ name: "example", source: "synthetic/skills" }],
    mcp: [
        { name: "portable", url: "https://synthetic.test/mcp" },
        {
            name: "env-header",
            url: "https://synthetic.test/mcp",
            headers: { "X-Api-Key": "${SYNTHETIC_KEY}" },
        },
        { name: "subset", url: "https://synthetic.test/mcp", targets: ["claude"] },
        {
            name: "oauth",
            url: "https://synthetic.test/mcp",
            oauth: { claude: { clientId: "synthetic" } },
        },
    ],
};

test("dotagents receives everything except custom MCP servers", () => {
    assert.deepEqual(dotagentsConfig(manifest), {
        version: 1,
        agents: ["claude", "codex"],
        skills: manifest.skills,
        mcp: [manifest.mcp[0], manifest.mcp[1]],
    });
});

test("servers needing client-specific settings are custom", () => {
    assert.deepEqual(
        manifest.mcp.filter(isCustomMcp).map((server) => server.name),
        ["subset", "oauth"],
    );
    // Headers belong to dotagents; Codex needs the whole value in one variable.
    assert.equal(
        isCustomMcp({
            name: "header",
            url: "https://synthetic.test/mcp",
            headers: { Authorization: "Bearer ${SYNTHETIC_TOKEN}" },
        }),
        false,
    );
});

test("the source inventory enables OpenCode as a dotagents target", () => {
    const source = parse(
        readFileSync(new URL("../agents/agents.toml", import.meta.url), "utf8"),
    );
    assert.ok(source.agents.includes("opencode"));
    assert.ok(dotagentsConfig(source).agents.includes("opencode"));
});
