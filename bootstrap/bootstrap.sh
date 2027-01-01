#!/usr/bin/env bash

set -e

##########################################################
############# juftin/dotfiles bootstrapping ##############
##########################################################

DOTFILES_REPO="${DOTFILES_REPO:-juftin/dotfiles}"
DOTFILES_BRANCH="${DOTFILES_BRANCH:-""}"
DOTFILES_DIR="${DOTFILES_DIR:-${HOME}/.dotfiles}"

if [[ $- == *i* ]]; then
	INTERACTIVE_SHELL=true
else
	INTERACTIVE_SHELL=false
fi

##########################################################
####################### ascii art ########################
##########################################################

# ANSI Color Codes
NO_COLOR='\033[0m'
RED='\033[0;31m'
ORANGE='\033[0;33m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
BOLD='\033[1m'

# ASCII Art
DOTFILES_ASCII_TEXT=$(
	cat <<EOF

${RED}   ██████╗  ██████╗ ████████╗███████╗██╗██╗     ███████╗███████╗${NO_COLOR}
${ORANGE}   ██╔══██╗██╔═══██╗╚══██╔══╝██╔════╝██║██║     ██╔════╝██╔════╝${NO_COLOR}
${YELLOW}   ██║  ██║██║   ██║   ██║   █████╗  ██║██║     █████╗  ███████╗${NO_COLOR}
${GREEN}   ██║  ██║██║   ██║   ██║   ██╔══╝  ██║██║     ██╔══╝  ╚════██║${NO_COLOR}
${BLUE}██╗██████╔╝╚██████╔╝   ██║   ██║     ██║███████╗███████╗███████║${NO_COLOR}
${PURPLE}╚═╝╚═════╝  ╚═════╝    ╚═╝   ╚═╝     ╚═╝╚══════╝╚══════╝╚══════╝${NO_COLOR}

EOF
)

# print the .dotfiles ASCII Art
function dotfiles_ascii() {
	echo -e "${DOTFILES_ASCII_TEXT}"
	echo ""
	log_event "info" "Bootstrapping ${PURPLE}${DOTFILES_REPO}${NO_COLOR} 🚀"
}

##########################################################
############ bootstrapping common functions ##############
##########################################################

###########################
# Clone From GitHub
###########################
function install_from_github() {
	local repo=$1
	local target=$2
	local branch=${3:-""}
	if [[ ! -d ${target} ]]; then
		if [[ -n ${branch} ]]; then
			log_event "info" "Cloning ${PURPLE}${repo}${NO_COLOR} (${ORANGE}${branch}${NO_COLOR}) from GitHub: ${GREEN}${target}${NO_COLOR} 🗂️"
			git clone -q --branch=${branch} https://github.com/${repo}.git ${target} &&
				log_event "info" "Installation of ${PURPLE}${repo}${NO_COLOR} successful 📪" ||
				log_event "error" "Installation of ${PURPLE}${repo}${NO_COLOR} failed 🚫"
		else
			log_event "info" "Cloning ${PURPLE}${repo}${NO_COLOR} from GitHub: ${GREEN}${target}${NO_COLOR} 🗂️"
			git clone -q https://github.com/${repo}.git ${target} &&
				log_event "info" "Installation of ${PURPLE}${repo}${NO_COLOR} successful 📪" ||
				log_event "error" "Installation of ${PURPLE}${repo}${NO_COLOR} failed 🚫"
		fi
	fi
}

###########################
# Install ~/.dotfiles
###########################
function install_dotfiles() {
	if [[ ! -d ${DOTFILES_DIR} ]]; then
		install_from_github "${DOTFILES_REPO}" "${DOTFILES_DIR}" "${DOTFILES_BRANCH}"
	else
		log_event "warning" "${PURPLE}${DOTFILES_DIR}${NO_COLOR} already exists, ${RED}skipping installation${NO_COLOR} 🚫"
	fi
}

###########################
# Initialize Submodules
###########################
function init_submodules() {
	log_event "info" "Cloning tools from GitHub 🔄"
	git -C "${DOTFILES_DIR}/bootstrap" submodule sync --quiet --recursive &
	spinner
	git -C "${DOTFILES_DIR}" submodule update --init --recursive --jobs 4 &>/dev/null &
	spinner
	log_event "info" "Cloned tools initialized ✅"
}

##########################################################
################ package installing ######################
##########################################################

DEPENDENCIES=(
	git
	curl
	zsh
	tar
	make
)

function install_dependencies() {
	local package
	local packages_to_install=()
	local need_libatomic=false

	###########################
	# Build packages to install
	###########################
	for package in "${DEPENDENCIES[@]}"; do
		if ! command -v "${package}" &>/dev/null; then
			packages_to_install+=("${package}")
		fi
	done
	if [[ $(uname) == "Linux" ]] && ! ldconfig -p 2>/dev/null | grep -q libatomic.so.1; then
		need_libatomic=true
	fi
	if [ ${#packages_to_install[@]} -eq 0 ] && [ "${need_libatomic}" == "false" ]; then
		return 0
	fi

	###########################
	# Determine Package Manager
	###########################
	if command -v apt &>/dev/null; then
		PACKAGE_MANAGER="apt"
		[ "${need_libatomic}" == "true" ] && packages_to_install+=("libatomic1")
	elif command -v dnf &>/dev/null; then
		PACKAGE_MANAGER="dnf"
		[ "${need_libatomic}" == "true" ] && packages_to_install+=("libatomic")
	elif command -v yum &>/dev/null; then
		PACKAGE_MANAGER="yum"
		[ "${need_libatomic}" == "true" ] && packages_to_install+=("libatomic")
	elif command -v pacman &>/dev/null; then
		PACKAGE_MANAGER="pacman"
	else
		log_event "error" "No package manager detected"
		exit 1
	fi

	###########################
	# apt update
	###########################
	if [ "${PACKAGE_MANAGER}" == "apt" ]; then
		if [ "${APT_UPDATED:-false}" == "false" ]; then
			log_event "info" "Fetching latest package information from ${BLUE}${PACKAGE_MANAGER}${NO_COLOR} ⬆️"
			apt update &>/dev/null &
			spinner
			APT_UPDATED=true
		fi
	fi

	###########################
	# Install the Dependencies
	###########################
	log_event "info" "Installing ${PURPLE}${packages_to_install[*]}${NO_COLOR} with ${BLUE}${PACKAGE_MANAGER}${NO_COLOR} 📦"
	if [ "${PACKAGE_MANAGER}" == "apt" ]; then
		apt install -y "${packages_to_install[@]}" &>/dev/null &
		spinner || log_event "error" "Failed to install ${PURPLE}${packages_to_install[@]}${NO_COLOR} with ${BLUE}${PACKAGE_MANAGER}${NO_COLOR}"
	elif [ "${PACKAGE_MANAGER}" == "dnf" ]; then
		dnf install -y "${packages_to_install[@]}" &>/dev/null &
		spinner || log_event "error" "Failed to install ${PURPLE}${packages_to_install[@]}${NO_COLOR} with ${BLUE}${PACKAGE_MANAGER}${NO_COLOR}"
	elif [ "${PACKAGE_MANAGER}" == "yum" ]; then
		yum install -y "${packages_to_install[@]}" &>/dev/null &
		spinner || log_event "error" "Failed to install ${PURPLE}${packages_to_install[@]}${NO_COLOR} with ${BLUE}${PACKAGE_MANAGER}${NO_COLOR}"
	elif [ "${PACKAGE_MANAGER}" == "pacman" ]; then
		pacman -Syu &>/dev/null &
		pacman --sync --refresh --noconfirm "${packages_to_install[@]}" &>/dev/null &
		spinner || log_event "error" "Failed to install ${PURPLE}${packages_to_install[@]}${NO_COLOR} with ${BLUE}${PACKAGE_MANAGER}${NO_COLOR}"
	fi
}

###########################
# Install mise & Tools
###########################
function install_mise() {
	export PATH="${HOME}/.local/bin:${HOME}/.local/share/mise/shims:${PATH}"
	if command -v mise &>/dev/null; then
		return 0
	fi
	log_event "info" "Installing ${PURPLE}mise${NO_COLOR} with ${BLUE}curl${NO_COLOR} 📦"
	run_with_spinner \
		"${PURPLE}mise${NO_COLOR} installed ✅" \
		"Failed to install ${PURPLE}mise${NO_COLOR} with ${BLUE}curl${NO_COLOR} 🚫" \
		bash -c "curl -fsSL https://mise.run | sh"
}

function run_with_spinner() {
	local success_msg=${1}
	local error_msg=${2}
	shift 2
	local log_file
	log_file=$(mktemp)
	"$@" &>"${log_file}" &
	local pid=$!
	spinner
	if wait "${pid}"; then
		log_event "info" "${success_msg}"
	else
		log_event "error" "${error_msg}"
		cat "${log_file}"
		rm -f "${log_file}"
		return 1
	fi
	rm -f "${log_file}"
}

function install_mise_tools() {
	log_event "info" "Installing tools with ${PURPLE}mise${NO_COLOR} 🛠️"
	mise trust "${HOME}/.config/mise" &>/dev/null || true
	run_with_spinner \
		"Tools installed with ${PURPLE}mise${NO_COLOR} ✅" \
		"Failed to install tools with ${PURPLE}mise${NO_COLOR} 🚫" \
		mise install --yes
}

##########################################################
####################### logging ##########################
##########################################################

function log_event() {
	LOGGING_TIMESTAMP="${BLUE}$(date +"%F %T,000")${NO_COLOR}"
	case "${1}" in
	"info")
		echo -e "${LOGGING_TIMESTAMP} ${GREEN}[    INFO]: ${NO_COLOR}${2}"
		;;
	"error")
		echo -e "${LOGGING_TIMESTAMP} ${RED}[   ERROR]: ${NO_COLOR}${2}"
		;;
	"warning")
		echo -e "${LOGGING_TIMESTAMP} ${ORANGE}[ WARNING]: ${NO_COLOR}${2}"
		;;
	"debug")
		echo -e "${LOGGING_TIMESTAMP} ${PURPLE}[   DEBUG]: ${NO_COLOR}${2}"
		;;
	"critical")
		echo -e "${LOGGING_TIMESTAMP} ${RED}[CRITICAL]: ${NO_COLOR}${2}"
		;;
	*)
		echo -e "${LOGGING_TIMESTAMP} ${GREEN}[    INFO]: ${NO_COLOR}${1}"
		;;
	esac
}

function spinner() {
	local pid=$!
	local delay=0.1
	local spinstr='|/-\\'
	local tput_available=$(command -v tput &>/dev/null)
	if [ "${tput_available}" ]; then
		tput civis
	fi
	while kill -0 $pid 2>/dev/null; do
		local temp=${spinstr#?}
		printf " %c  " "$spinstr"
		spinstr=$temp${spinstr%"$temp"}
		sleep $delay
		printf "\b\b\b\b\b\b"
	done
	if [ "${tput_available}" ]; then
		tput cnorm
	fi
	printf "    \b\b\b\b"
}

function log_success() {
	log_event "info" "Enjoy your new ✨ ${PURPLE}.dotfiles${NO_COLOR} ✨"
	log_event "info" "Bootstrapping ${PURPLE}${DOTFILES_REPO}${NO_COLOR} ${GREEN}complete${NO_COLOR} 🎉"
}

##########################################################
##################### symlinking #########################
##########################################################

function symlink_item() {
	local source="${1}"
	local destination="${2}"

	# if the source does not exist, log an error and return
	if [ ! -e "${source}" ]; then
		log_event "error" "Source ${GREEN}${source}${NO_COLOR} does not exist"
		return 1
	fi

	# if the destination exists and is a symlink and the source is the same, return
	if [ -L "${destination}" ] && [ "$(readlink "${destination}")" == "${source}" ]; then
		log_event "info" "Symlink ${BLUE}${destination}${NO_COLOR} already exists, skipping ✅"
		return 0
	elif [ -L "${destination}" ]; then
		log_event "info" "Removing existing symlink ${RED}${destination}${NO_COLOR} 🗑️"
		rm "${destination}"
	elif [ ! -d "$(dirname "${destination}")" ]; then
		mkdir -p "$(dirname "${destination}")"
	fi

	# if the destination exists and is a file or directory
	if [ -e "${destination}" ]; then
		local timestamp=$(date +"%Y%m%d%H%M%S" | cut -c 1-12)
		local backup_destination="${destination}.${timestamp}"
		log_event "warning" "Backing up existing file/directory ${GREEN}${destination}${NO_COLOR} to ${BLUE}${backup_destination}${NO_COLOR} 💾"
		mv "${destination}" "${backup_destination}"
	fi

	# create the symlink
	log_event "info" "Creating symlink ${GREEN}${destination}${NO_COLOR} 🔗"
	ln -s "${source}" "${destination}"
}

##########################################################
###################### symlinks ##########################
##########################################################

function symlink_mise() {
	mkdir -p "${HOME}/.config/mise"
	for mise_cfg in "${DOTFILES_DIR}"/tools/mise/config*.toml; do
		symlink_item "${mise_cfg}" "${HOME}/.config/mise/$(basename "${mise_cfg}")"
	done
}

function symlink_ai_files() {
	# The installer generates agents.toml; the lockfile is written through its symlink.
	mkdir -p "${HOME}/.agents"
	symlink_item "${DOTFILES_DIR}/ai/agents/agents.lock" "${HOME}/.agents/agents.lock"
	# Optional private skills are kept out of version control.
	mkdir -p "${DOTFILES_DIR}/ai/agents/private"
	symlink_item "${DOTFILES_DIR}/ai/agents/private" "${HOME}/.agents/private"
	mkdir -p "${HOME}/.agents/skills"
	# Claude
	mkdir -p "${HOME}/.claude"
	symlink_item "${DOTFILES_DIR}/ai/global/AGENTS.md" "${HOME}/.claude/CLAUDE.md"
	symlink_item "${DOTFILES_DIR}/ai/claude/statusline.sh" "${HOME}/.claude/statusline.sh"
	# Codex
	mkdir -p "${HOME}/.codex"
	symlink_item "${DOTFILES_DIR}/ai/global/AGENTS.md" "${HOME}/.codex/AGENTS.md"
	# OpenCode
	mkdir -p "${HOME}/.config/opencode"
	symlink_item "${DOTFILES_DIR}/ai/global/AGENTS.md" "${HOME}/.config/opencode/AGENTS.md"
	# Antigravity
	mkdir -p "${HOME}/.gemini"
	symlink_item "${DOTFILES_DIR}/ai/global/AGENTS.md" "${HOME}/.gemini/GEMINI.md"
}

function symlink_dotfiles() {
	symlink_mise
	mkdir -p "${DOTFILES_DIR}/ai/agents/private" "${HOME}/.agents/skills"
	mise trust "${HOME}/.config/mise" &>/dev/null || true

	local pkgs_env="pkgs-linux"
	if [[ $(uname) == "Darwin" ]]; then
		pkgs_env="pkgs-macos"
	fi
	log_event "info" "Deploying dotfiles with ${PURPLE}mise${NO_COLOR} 🔗"
	run_with_spinner \
		"Dotfiles deployed with ${PURPLE}mise${NO_COLOR} ✅" \
		"Failed to deploy dotfiles with ${PURPLE}mise${NO_COLOR} 🚫" \
		mise -E "${pkgs_env}" dot apply --force --yes
}

function install_ai_agents() {
	if ! command -v npm >/dev/null 2>&1; then
		log_event "error" "npm is required to install agent files (Node.js 20+)"
		return 1
	fi
	log_event "info" "Installing agent files with ${PURPLE}dotagents${NO_COLOR} 🤖"
	local tooling_dir="${DOTFILES_DIR}/ai/tooling"
	local npm_cmd=""
	if ! cmp -s "${tooling_dir}/package-lock.json" "${tooling_dir}/node_modules/.package-lock.json"; then
		npm_cmd="npm ci --prefix \"${tooling_dir}\" --ignore-scripts --no-audit --no-fund --silent && "
	fi
	run_with_spinner \
		"Agent files installed with ${PURPLE}dotagents${NO_COLOR} ✅" \
		"Failed to install agent files with ${PURPLE}dotagents${NO_COLOR} 🚫" \
		bash -c "${npm_cmd}node \"${tooling_dir}/install.mjs\""
}

##########################################################
######################## script ##########################
##########################################################

if [ "${1:-}" = "--agents" ]; then
	symlink_ai_files
	install_ai_agents
	exit 0
fi

dotfiles_ascii
install_dependencies
install_mise
install_dotfiles
init_submodules
symlink_dotfiles
install_mise_tools
if [ "${DOTFILES_SKIP_AGENTS:-0}" != "1" ]; then
	install_ai_agents
fi
log_success
