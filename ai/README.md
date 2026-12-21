# Agent files

`agents/agents.toml` is the source inventory for skills and MCP servers.
[dotagents](https://github.com/getsentry/dotagents) installs everything it supports.
`tooling/install.mjs` is a thin layer for the rest:

-   merges app preferences into machine-local settings files, so project trust and
    other local state never reach Git;
-   writes MCP servers that dotagents cannot represent.

The installer writes `~/.agents/agents.toml` with only dotagents fields, then runs
`dotagents --global install`. JavaScript sources, tests, and the pinned dotagents
version live in `tooling/`. The checked-in manifest enables Claude, Codex,
OpenCode, and Antigravity.

From the repository root:

```shell
make agents-install
make agents-check
make agents-test
```

The full bootstrap also installs agent files. Container builds set
`DOTFILES_SKIP_AGENTS=1` to skip this installation; the explicit
`make agents-install` target always installs agents. Node.js 20+, npm, and Git
are required.

## Source files

| Source                 | Installed location                                                                                 | Management                         |
| ---------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `global/AGENTS.md`     | `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, `~/.config/opencode/AGENTS.md`, `~/.gemini/GEMINI.md` | Shared instruction symlinks        |
| `agents/agents.toml`   | `~/.agents/agents.toml`                                                                            | Generated dotagents manifest       |
| `agents/agents.lock`   | `~/.agents/agents.lock`                                                                            | Lockfile symlink                   |
| `agents/private/`      | `~/.agents/private/`                                                                               | Optional, gitignored local skills  |
| `claude/settings.json` | `~/.claude/settings.json`                                                                          | Preferences merged into local file |
| `claude/statusline.sh` | `~/.claude/statusline.sh`                                                                          | App-specific symlink               |
| `codex/config.toml`    | `~/.codex/config.toml`                                                                             | Preferences merged into local file |

## Manifest extensions

Everything in `agents.toml` is standard dotagents except the MCP fields below,
which the installer handles and strips from the generated manifest. No plugins are
declared: dotagents installs plugin bundles but leaves activating them to each
client, so prefer a plugin's skills and MCP servers as separate entries.

Headers that reference credentials must be exactly one `${VAR}`, holding the whole
value (for example `GITHUB_MCP_AUTHORIZATION="Bearer <token>"`): Claude expands it
at runtime and dotagents writes it to Codex's `env_http_headers`. Codex never
expands placeholders inside a longer value such as `Bearer ${VAR}`.

An MCP server is written by the installer instead of dotagents when it declares
`targets` (a subset of clients) or `oauth` (a pre-registered client, in each app's
own keys):

```toml
[[mcp]]
name = "slack"
url = "https://mcp.slack.com/mcp"
targets = ["claude"]

[mcp.oauth.claude]
clientId = "${SLACK_MCP_CLIENT_ID}"
callbackPort = 3118
```

`${VAR}` placeholders in `oauth` values are expanded from the environment when the
installer writes the client's local config, so client IDs stay out of Git. Install
and check fail with the variable's name when it is unset. In this example, Slack's
client ID comes from the `.mcp.json` of
[slackapi/slack-skills-plugin](https://github.com/slackapi/slack-skills-plugin),
exported as `SLACK_MCP_CLIENT_ID`.

## Changes and authentication

Edit `agents/agents.toml`, then run `make agents-install`. Removing an MCP server
from the manifest does not remove it from the clients; use `claude mcp remove
<name> -s user` and `codex mcp remove <name>`. Dropping a client from a custom server's `targets`
does remove it from that client.

OAuth servers still require signing in separately in each app (`/mcp` in Claude,
`codex mcp login <name>` in Codex).

`make agents-check` runs dotagents' doctor, then verifies the generated manifest and
the custom MCP servers in each client. It also detects drift: user-level skills,
subagents, MCP servers, plugins, and marketplaces that the manifest does not
declare, and instruction files that do not link to `global/AGENTS.md`. Client
built-ins (Claude's official marketplace, OpenAI's bundled Codex plugins, and the
ChatGPT app's `cua_repl` server) are not drift. Project-level plugins and MCP servers
in `~/.claude.json` are listed for information only. Any warning, error, or drift
fails the check; it only reads files and prints names, never values.

Private skills can be placed under `agents/private/<name>/SKILL.md`. This
directory is ignored by Git.

## OpenCode and Antigravity

Both are dotagents clients. OpenCode reads the standalone skills in
`~/.agents/skills/` directly, and dotagents merges portable MCP servers into
`~/.config/opencode/opencode.json`. For Antigravity, dotagents links the skills
directory into `~/.gemini/config/skills` and writes portable MCP servers to
`~/.gemini/config/mcp_config.json`. Custom MCP servers and preference merging
apply to Claude and Codex only. Bootstrap links `global/AGENTS.md` to
`~/.config/opencode/AGENTS.md` and `~/.gemini/GEMINI.md`.
