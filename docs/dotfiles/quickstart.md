# QuickStart

## Run the [installation](installation.md) script

=== "curl"

    ```shell
    curl -fsSL https://juftin.com/dotfiles/get | bash
    ```

=== "wget"

    ```shell
    wget -qO- https://juftin.com/dotfiles/get | bash
    ```

> [!NOTE]
> If you're not comfortable running a script from the internet,
> check out the [manual installation](installation.md#manual-installation)
> instructions.

## Install full workstation [dependencies](dependencies.md)

```shell
dotfiles deps
```

!!! note

    This runs `mise install` and `mise bootstrap packages apply` with the OS profile:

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

## Set `zsh` as the default shell

If not already set, update the default shell to `zsh`:

```shell
chsh -s $(which zsh)
zsh
```

## Set up `git` credentials

```shell
gh auth login
```

## Install Python Versions (Optional)

The following command will install the latest versions
of Python `3.12`, `3.11`, `3.10`, `3.9`, and `3.8`.
`3.11` is the current default.

```shell
dotfiles python-install-all
```

> [!NOTE]
> This is the same as running:
>
> ```shell
> uv python install 3.13 3.12 3.11 3.10 3.9
> uv python install 3.12 --default --preview-features python-install-default
> ```
