# Dependencies

Dependencies in this project are managed with [mise](https://mise.jdx.dev/) using a
minimal base configuration and `MISE_ENV` overlays under `tools/mise/`:

-   **`tools/mise/config.toml`**: minimal base tools (`fzf`, `gh`, `node`, `starship`, `uv`, `zoxide`) installed automatically by `bootstrap.sh`
-   **`tools/mise/config.tools.toml`**: full cross-platform CLI tools and language runtimes (`MISE_ENV=tools`)
-   **`tools/mise/config.python.toml`**: Python CLI tools via `pypi:`/`uvx` (`MISE_ENV=python`)
-   **`tools/mise/config.agents.toml`**: lightweight standalone overlay for AI agent environments (`MISE_ENV=agents`)
-   **`tools/mise/config.pkgs-macos.toml`**: macOS Homebrew formulae, GUI casks, and fonts (`MISE_ENV=pkgs-macos`)
-   **`tools/mise/config.pkgs-admin.toml`**: macOS admin casks requiring `sudo` (`dotfiles deps-admin`)
-   **`tools/mise/config.pkgs-linux.toml`**: Linux system/build packages for `apt`, `dnf`, and `pacman` (`MISE_ENV=pkgs-linux`)

## Installation

The `dotfiles deps` command installs the full workstation profile for the current
operating system (`tools,python,pkgs-macos` on macOS or `tools,python,pkgs-linux` on Linux):

```shell
dotfiles deps
```

### Manual Usage

=== "macOS"

    ```shell
    MISE_ENV=tools,python,pkgs-macos mise install
    MISE_ENV=tools,python,pkgs-macos mise bootstrap packages apply
    ```

=== "Linux"

    ```shell
    MISE_ENV=tools,python,pkgs-linux mise install
    MISE_ENV=tools,python,pkgs-linux mise bootstrap packages apply
    ```

<details><summary>📄 Base (tools/mise/config.toml)</summary>
<p>

```toml
--8<-- "tools/mise/config.toml"
```

</p>
</details>

<details><summary>📄 CLI Tools & Runtimes (tools/mise/config.tools.toml)</summary>
<p>

```toml
--8<-- "tools/mise/config.tools.toml"
```

</p>
</details>

<details><summary>📄 Python Tools (tools/mise/config.python.toml)</summary>
<p>

```toml
--8<-- "tools/mise/config.python.toml"
```

</p>
</details>

<details><summary>📄 macOS Packages (tools/mise/config.pkgs-macos.toml)</summary>
<p>

```toml
--8<-- "tools/mise/config.pkgs-macos.toml"
```

</p>
</details>

<details><summary>📄 macOS Admin Packages (tools/mise/config.pkgs-admin.toml)</summary>
<p>

```toml
--8<-- "tools/mise/config.pkgs-admin.toml"
```

</p>
</details>

<details><summary>📄 Agent Tools (tools/mise/config.agents.toml)</summary>
<p>

```toml
--8<-- "tools/mise/config.agents.toml"
```

</p>
</details>

<details><summary>📄 Linux Packages (tools/mise/config.pkgs-linux.toml)</summary>
<p>

```toml
--8<-- "tools/mise/config.pkgs-linux.toml"
```

</p>
</details>

## Cleanup

To remove unused `mise` tool versions or unconfigured system packages:

```shell
mise prune --dry-run
MISE_ENV=tools,python,pkgs-macos mise bootstrap packages status
```
