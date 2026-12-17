# ✨ Features

Installation and setup of the `dotfiles` project is the use of an opinionated set of
tools and configurations. These configurations are based on my personal preferences
and are designed to be sensible defaults for most users.

This project functions by symbolically linking the configuration files and directories
in this repository to their appropriate locations on your system. Some tools and
frameworks require that you clone the repository locally, this project uses git
submodules to manage these dependencies.

## Shell Configuration

### Zsh

the Z shell (zsh) is set up with a number of frameworks and plugins to make
your terminal experience more productive and enjoyable:

-   Frameworks and Themes
    -   [ohmyzsh/oh-my-zsh] - The framework for managing your zsh shell
    -   [starship/starship] - The minimal, blazing-fast, and infinitely customizable prompt for any shell!
-   oh-my-zsh Plugins
    -   [oh-my-zsh/git] - Git aliases and functions
    -   [oh-my-zsh/dotenv] - Loads environment variables from `.env` for the current directory
    -   [oh-my-zsh/macos] - macOS-specific configuration for zsh
    -   [oh-my-zsh/z] - Tracks your most used directories, based on 'frecency'
    -   [oh-my-zsh/web-search] - Search the web from the terminal
    -   [zdharma-continuum/fast-syntax-highlighting] - Syntax highlighting for zsh
    -   [zsh-users/zsh-autosuggestions] - Fish-like autosuggestions for zsh
    -   [zsh-users/zsh-completions] - Additional completion definitions for zsh

### Aliases

-   `c` - clear the terminal
-   `ll` - list files in long format

### Functions

#### Dotfiles Management

The `dotfiles` command is a wrapper around the `dotfiles` project and provides
a number of useful operations:

```bash exec="on" result="text" title="dotfiles"
make | sed 's/\x1b\[[0-9;]*m//g'
```

#### Directory Operations

-   `mkcd`: Create a directory and change to it.
-   `mktmpdir`: Create a temporary directory.
-   `mkcdtmp`: Create a temporary directory and change to it.
-   `ideacd`: Open a directory in the IDE and switch to it.
-   `runin`: Run command in another directory and return.

#### Git Operations

-   `check`: Checkout a branch.
-   `git-remove-deleted`: Remove branches that have been deleted.
-   `git-tree`: Display a tree considering `.gitignore`.

#### Search Operations

-   `f`: Find a file by name.
-   `r`: Grep recursively.

#### Miscellaneous Tasks

-   `is_command`: Check if a command exists.
-   `date_iso8601`: Generate an ISO8601 formatted date string.
-   `hash_sha256`: Generate a SHA-256 hash of a file, string, or stdin.
-   `untar`: Unpack a tarball or zip file.

#### AWS Operations

-   `aws-docker-login`: Login to AWS ECR.

#### Logging

-   `log_event`: Log an event with a timestamp and a message. Supports different
    levels such as info, error, warning, debug, and critical.

### Executables

-   [has]: Check if a program exists, and its version
-   [now]: Get the current date and time

## Python

-   [uv] for managing Python versions and CLI tools

### hatch

-   Sensible defaults for `hatch`

??? note "📄 hatch/config.toml"

    ```toml
    --8<-- "tools/hatch/config.toml"
    ```

## git

-   Reasonable settings at `~/.gitconfig`
-   Reasonable global gitignore at `~/.gitignore`
-   `gh` ([GitHub CLI]) for git auth and GitHub interactions

??? note "📄 .gitconfig"

    ```shell
    --8<-- "git/.gitconfig"
    ```

??? note "📄 .gitignore"

    ```shell
    --8<-- "git/.gitignore"
    ```

## Neovim

[Neovim](https://neovim.io/) is a highly configurable, Vim-based text editor.
The configuration of Neovim is managed by the `dotfiles` project and is
configured with the [nvim-lua/kickstart.nvim](https://github.com/nvim-lua/kickstart.nvim)
project template.

??? important "Neovim on Linux"

    Not all linux distributions have the latest version of Neovim available
    in their package managers. `dotfiles` installs the latest Neovim release
    via `mise` (`MISE_ENV=tools mise install neovim`).

## Applications and Tools

-   [Agent files](https://github.com/juftin/dotfiles/tree/main/ai) are managed with
    dotagents and this repository. Run `dotfiles agents-install` to refresh Claude,
    Codex, and OpenCode instructions, skills, MCP servers, and app settings.
    Antigravity support is available as an opt-in for other machines.

-   [awsume] is an AWS role management tool configured with `dotfiles`. See the
    [awsume docs](../dev-setup/aws.md#awsume) in `dev-setup` for more information.

### macOS

A good number of macOS-specific applications are installed via `mise` (`brew:` and `brew-cask:`),
they're enumerated in `tools/mise/config.pkgs-macos.toml` which is documented in the
[dependencies](../dotfiles/dependencies.md) section.

-   [Hammerspoon](https://www.hammerspoon.org/) - installation of the
    [hammerspoon-shiftit](https://github.com/peterklijn/hammerspoon-shiftit)
    plugin which provides window management functionality. See the
    [shiftit docs](../dev-setup/apps.md#shiftit) in `dev-setup` for more information.

### Linux

Similarly, Linux system/build packages are managed via `mise` (`apt:`, `dnf:`, `pacman:`),
they're enumerated in `tools/mise/config.pkgs-linux.toml` which is documented in the
[dependencies](../dotfiles/dependencies.md) section.

[OhMyBash]: https://github.com/ohmybash/oh-my-bash
[OhMyZsh]: https://ohmyz.sh/
[zsh-users/zsh-autosuggestions]: https://github.com/zsh-users/zsh-autosuggestions
[zsh-users/zsh-completions]: https://github.com/zsh-users/zsh-completions
[zdharma-continuum/fast-syntax-highlighting]: https://github.com/zdharma-continuum/fast-syntax-highlighting
[aliases]: https://github.com/ohmyzsh/ohmyzsh/tree/master/plugins/git
[ohmyzsh/oh-my-zsh]: https://github.com/ohmyzsh/oh-my-zsh
[zdharma-continuum/fast-syntax-highlighting]: https://github.com/zdharma-continuum/fast-syntax-highlighting
[zsh-users/zsh-autosuggestions]: https://github.com/zsh-users/zsh-autosuggestions
[starship/starship]: https://github.com/starship/starship
[oh-my-zsh/git]: https://github.com/ohmyzsh/ohmyzsh/tree/master/plugins/git
[oh-my-zsh/dotenv]: https://github.com/ohmyzsh/ohmyzsh/tree/master/plugins/dotenv
[oh-my-zsh/macos]: https://github.com/ohmyzsh/ohmyzsh/tree/master/plugins/macos
[oh-my-zsh/autojump]: https://github.com/ohmyzsh/ohmyzsh/tree/master/plugins/autojump
[oh-my-zsh/web-search]: https://github.com/ohmyzsh/ohmyzsh/tree/master/plugins/web-search
[oh-my-zsh/z]: https://github.com/ohmyzsh/ohmyzsh/tree/master/plugins/z
[zsh-users/zsh-completions]: https://github.com/zsh-users/zsh-completions
[zsh-users/zsh-history-substring-search]: https://github.com/zsh-users/zsh-history-substring-search
[GitHub CLI]: https://cli.github.com/
[awsume]: https://awsu.me/
[has]: https://github.com/kdabir/has
[now]: https://github.com/apankrat/now.sh
[uv]: https://github.com/astral-sh/uv
