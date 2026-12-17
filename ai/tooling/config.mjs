import { getAgent } from "@sentry/dotagents/dist/targets/registry.js";
import { isCustomMcp, targets } from "./manifest.mjs";

/** Merge portable preferences while retaining settings owned by each application. */
export function mergeSettings(current, preferences) {
    const merged = { ...current };
    for (const [key, value] of Object.entries(preferences)) {
        merged[key] =
            value && typeof value === "object" && !Array.isArray(value)
                ? mergeSettings(current?.[key] ?? {}, value)
                : value;
    }
    return merged;
}

/** Expand `${VAR}` in a string from the environment; errors name only the variable. */
function expand(value, environment) {
    if (typeof value !== "string") return value;
    return value.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_, name) => {
        if (!environment[name]) {
            throw new Error(`Set ${name} before installing MCP servers.`);
        }
        return environment[name];
    });
}

/** Serialize the servers dotagents cannot represent, using each client's own keys. */
export function customMcp(manifest, agent, environment = process.env) {
    const servers = (manifest.mcp ?? []).filter(
        (server) => isCustomMcp(server) && targets(manifest, server).includes(agent),
    );
    return Object.fromEntries(
        servers.map(({ targets: _, oauth, ...server }) => {
            const [name, entry] = getAgent(agent).serializeServer(server);
            if (!oauth?.[agent]) return [name, entry];
            // OAuth client settings stay out of Git; resolve them when writing local config.
            const resolved = Object.entries(oauth[agent]).map(([key, value]) => [
                key,
                expand(value, environment),
            ]);
            return [name, { ...entry, oauth: Object.fromEntries(resolved) }];
        }),
    );
}

/** Write custom servers, removing custom servers that no longer target this client. */
export function applyCustomMcp(current, manifest, agent) {
    const key = agent === "claude" ? "mcpServers" : "mcp_servers";
    const servers = { ...current[key] };
    for (const server of manifest.mcp ?? []) {
        if (isCustomMcp(server)) delete servers[server.name];
    }
    return { ...current, [key]: { ...servers, ...customMcp(manifest, agent) } };
}
