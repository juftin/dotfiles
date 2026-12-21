import assert from "node:assert/strict";
import test from "node:test";
import { applyCustomMcp, customMcp, mergeSettings } from "./config.mjs";

test("portable settings preserve project trust, plugins, and other local preferences", () => {
    const current = {
        features: { local_feature: true, apps: true },
        projects: { "/tmp/example": { trust_level: "trusted" } },
        plugins: { "example@local": { enabled: true } },
    };
    const result = mergeSettings(current, {
        features: { apps: false },
        model: "example-model",
    });
    assert.equal(result.features.apps, false);
    assert.equal(result.features.local_feature, true);
    assert.deepEqual(result.projects, current.projects);
    assert.deepEqual(result.plugins, current.plugins);
    assert.equal(current.features.apps, true);
});

const manifest = {
    version: 1,
    agents: ["claude", "codex"],
    mcp: [
        { name: "portable", url: "https://synthetic.test/portable" },
        {
            name: "oauth",
            url: "https://synthetic.test/oauth",
            targets: ["claude"],
            oauth: {
                claude: { clientId: "claude-client", callbackPort: 3000 },
                codex: { client_id: "codex-client" },
            },
        },
    ],
};

test("custom servers use each client's native authentication settings", () => {
    assert.deepEqual(customMcp(manifest, "claude"), {
        oauth: {
            type: "http",
            url: "https://synthetic.test/oauth",
            oauth: { clientId: "claude-client", callbackPort: 3000 },
        },
    });
    assert.deepEqual(customMcp(manifest, "codex"), {});
});

test("OAuth placeholders expand from the environment at install time", () => {
    const placeholders = {
        ...manifest,
        mcp: [
            {
                name: "oauth",
                url: "https://synthetic.test/oauth",
                oauth: {
                    claude: { clientId: "${SYNTHETIC_CLIENT}", callbackPort: 3000 },
                },
            },
        ],
    };
    assert.deepEqual(
        customMcp(placeholders, "claude", { SYNTHETIC_CLIENT: "synthetic-id" }).oauth
            .oauth,
        { clientId: "synthetic-id", callbackPort: 3000 },
    );
    assert.throws(
        () => customMcp(placeholders, "claude", {}),
        (error) =>
            /Set SYNTHETIC_CLIENT before installing/.test(error.message) &&
            !error.message.includes("synthetic-id"),
    );
});

test("custom MCP updates preserve other servers and drop untargeted custom ones", () => {
    const current = {
        model: "local",
        mcp_servers: {
            unrelated: { url: "https://synthetic.test/unrelated" },
            portable: { url: "https://synthetic.test/portable" },
            oauth: { url: "https://synthetic.test/oauth" },
        },
    };
    const result = applyCustomMcp(current, manifest, "codex");
    assert.equal(result.model, "local");
    assert.deepEqual(Object.keys(result.mcp_servers).sort(), ["portable", "unrelated"]);
    assert.ok(current.mcp_servers.oauth);
});
