#!/usr/bin/env bash
#
# rebuild-all.sh - Remove build output and caches, then rebuild everything.
#
# Unlike clean-all.sh, it keeps pnpm-lock.yaml and app/backend/.wrangler
# (local D1, KV and R2 data). Stop wrangler dev / vite before running it.
#
# Usage: ./scripts/rebuild-all.sh [--deps] [--dry-run]

set -euo pipefail

WORKSPACE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

REMOVE_DEPS=false
DRY_RUN=false

# Print the command line help
usage() {
	echo "Usage: $0 [options]"
	echo ""
	echo "Options:"
	echo "  --deps      Also remove every node_modules folder"
	echo "  --dry-run   List what would be removed, then exit"
	echo "  -h, --help  Show this help"
}

# Print a step header
step() {
	echo ""
	echo "[rebuild-all] $1"
}

# Print the paths of build output and caches, NUL separated
find_artifacts() {
	find . \( -name node_modules -o -name .git -o -name .wrangler \) -prune -o \
		\( \( -type d \( -name dist -o -name .svelte-kit -o -name .turbo \) \) -o \( -type f -name '*.tsbuildinfo' \) \) \
		-prune -print0

	# caches and generated files outside the patterns above
	local path
	for path in ./app/frontend/node_modules/.vite ./app/backend/public/_app; do
		if [ -e "$path" ]; then printf '%s\0' "$path"; fi
	done

	if [ "$REMOVE_DEPS" = true ]; then find . -type d -name node_modules -prune -print0; fi
}

for arg in "$@"; do
	case "$arg" in
		--deps) REMOVE_DEPS=true ;;
		--dry-run) DRY_RUN=true ;;
		-h | --help) usage; exit 0 ;;
		*) echo "[rebuild-all] unknown option: $arg" >&2; usage >&2; exit 1 ;;
	esac
done

cd "$WORKSPACE_ROOT"

if [ "$DRY_RUN" = true ]; then
	find_artifacts | tr '\0' '\n'
	exit 0
fi

step "Removing build output and caches..."
find_artifacts | xargs -0 -r rm -rf

step "Installing dependencies..."
pnpm install

step "Building the theme..."
pnpm run build:theme

# 'pnpm build' is not used here: it runs in parallel and ignores the dependency order
step "Building libraries and modules..."
pnpm run predev

step "Building the app frontend..."
pnpm --filter app-frontend build

step "Done. Start the backend with: cd app/backend && pnpm dev"
