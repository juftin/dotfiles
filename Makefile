SHELL := /bin/bash
MAKE_DIR:=$(shell dirname $(realpath $(firstword $(MAKEFILE_LIST))))
OS := $(shell uname -s)

##@ dotfiles 🚀

.PHONY: bootstrap
bootstrap: ## Initialize the project by running the bootstrap script.
	$(SHELL) $(MAKE_DIR)/bootstrap/bootstrap.sh

.PHONY: deps
deps: ## Install full workstation dependencies using mise.
	$(SHELL) "$(MAKE_DIR)/bin/dotfiles-project-deps"

.PHONY: deps-admin
deps-admin: ## Install admin macOS packages via mise (requires sudo).
	MISE_ENV=pkgs-admin MISE_BREW_CASK_OPT_APPDIR="$${MISE_BREW_CASK_OPT_APPDIR:-$${HOME}/Applications}" mise bootstrap packages apply --yes

.PHONY: sync
sync: ## Update the project and its submodules.
	@echo "Updating dotfiles and its submodules 🔄"
	git pull --recurse-submodules --jobs=4
	@echo "Dotfiles synced successfully 🎉"

##@ agents 🤖

.PHONY: agents-install
agents-install: ## Install shared agent files and app settings.
	DOTFILES_DIR="$(MAKE_DIR)" $(SHELL) "$(MAKE_DIR)/bootstrap/bootstrap.sh" --agents

.PHONY: agents-check
agents-check: ## Check the global dotagents installation.
	node "$(MAKE_DIR)/ai/tooling/check.mjs"

.PHONY: agents-test
agents-test: ## Test agent configuration merging and Antigravity generation.
	npm --prefix "$(MAKE_DIR)/ai/tooling" test

.PHONY: python-install-all
python-install-all: ## Install all python versions via mise.
	@echo "Installing Python versions via mise 🐍"
	MISE_ENV=tools mise install python --yes
	@echo "Python versions installed successfully 🎉"

##@ general 🌐

.PHONY: version
version: ## Show the version of the project.
	@git fetch --unshallow 2>/dev/null || true
	@git fetch --tags 2>/dev/null || true
	@echo "dotfiles $$(git describe --tags --abbrev=0)"

##################################################
# dotfiles development - do not autodocument these
##################################################

# Lint with pre-commit
.PHONY: fmt
fmt:
	pre-commit run --all-files

# Build the documentation
.PHONY: docs
docs:
	hatch run docs:serve --livereload

# Build the Docker Image
.PHONY: docker-build
docker-build:
	docker build -t juftin/juftin:latest .

# Run the Docker Image
.PHONY: docker-run
docker-run:
	docker run --rm -it --env TERM --env COLORTERM juftin/juftin:latest

# Pull / Recreate all Submodules
.PHONY: submodules
submodules:
	git submodule update --init --recursive --remote --jobs=4
	git pull --recurse-submodules --jobs=4

.DEFAULT_GOAL := help
.PHONY: help
help: ## Show this help message and exit.
################################################
# Auto-Generated Help:
# - "##@" denotes a target category
# - "##" denotes a specific target description
###############################################
	@awk 'BEGIN {FS = ":.*##"; printf "Usage:\n  dotfiles \033[36m<target>\033[0m\n"} /^[a-zA-Z_0-9-]+:.*?##/ { printf "  \033[36m%-19s\033[0m %s\n", $$1, $$2 } /^##@/ { printf "\n\033[1m%s\033[0m\n", substr($$0, 5) } ' $(MAKEFILE_LIST)
