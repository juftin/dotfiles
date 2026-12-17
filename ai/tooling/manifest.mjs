export const clients = ["claude", "codex"];

/** Resolve an entry's clients; clients absent from the manifest never receive it. */
export function targets(manifest, entry) {
    return (entry.targets ?? manifest.agents).filter((agent) =>
        manifest.agents.includes(agent),
    );
}

/** Servers dotagents cannot represent: client subsets or pre-registered OAuth clients. */
export function isCustomMcp(server) {
    return Boolean(server.targets || server.oauth);
}

/** Compile the source inventory for dotagents, leaving custom MCP servers to the installer. */
export function dotagentsConfig(manifest) {
    return {
        ...manifest,
        mcp: (manifest.mcp ?? []).filter((server) => !isCustomMcp(server)),
    };
}
