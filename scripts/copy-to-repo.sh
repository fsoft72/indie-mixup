#!/bin/bash

# copy-to-repo.sh
#
# Sends the framework files of this consumer app back to cf-liwe3-ng, so the
# changes made here to liwe3 can be committed upstream. Run it from the root of
# the app.
#
# Only the files TRACKED by git are copied: node_modules, dist, caches and any
# other untracked file are never sent. Files the app owns are never sent
# either: AGENTS.md, dprint.json, the app rules of liwe3-update.sh and the
# paths listed in scripts/data/copy-to-repo.exclude (optional, one path per
# line, an entry ending with "/" matches a whole directory, "#" comments).
#
# The copy is refused when the liwe3 installed here is older than cf-liwe3-ng
# (according to scripts/data/liwe3-update.manifest): the older files would undo
# the upstream changes. Run scripts/liwe3-update.sh first, or use --force.
#
# Files deleted here are NOT deleted in cf-liwe3-ng: remove them there by hand.
#
# Usage: ./scripts/copy-to-repo.sh [--dry-run] [--force] [DEST_REPO]
#   --dry-run   list the files that would be copied, change nothing
#   --force     copy even when the liwe3 installed here is older than cf-liwe3-ng
#   DEST_REPO   the cf-liwe3-ng checkout (default: ../cf-liwe3-ng)

set -euo pipefail

DEST_REPO="../cf-liwe3-ng"
MANIFEST="scripts/data/liwe3-update.manifest"
EXCLUDE_FILE="scripts/data/copy-to-repo.exclude"

# Tracked paths sent upstream
SOURCE_PATHS=(
    liwe3
    scripts
    work/agents
    work/templates
    .agents
    work/modules/activitylog.json
    work/modules/credentials.json
    work/modules/notifier.json
    work/modules/system.json
    work/modules/tags.json
    work/modules/user.json
    work/modules/upload.json
    work/modules/wallet.json
    .githooks/README.md
    .githooks/pre-commit
    .githooks/prepare-commit-msg
)

# Files owned by the app, never sent upstream
ALWAYS_EXCLUDED=(
    AGENTS.md
    dprint.json
    scripts/data/liwe3-update.local.conf
    scripts/data/liwe3-update.conf
    "$MANIFEST"
    "$EXCLUDE_FILE"
)

DRY_RUN=0
FORCE=0

# Print the command line help
usage() {
    echo "Usage: $0 [--dry-run] [--force] [DEST_REPO]"
}

for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        --force) FORCE=1 ;;
        -h | --help) usage; exit 0 ;;
        -*) echo "Unknown option: $arg" >&2; usage >&2; exit 1 ;;
        *) DEST_REPO="$arg" ;;
    esac
done

# _matches PATH ENTRY...
# Returns 0 if PATH matches one of the ENTRY patterns. An entry ending with "/"
# is a directory prefix match, anything else is an exact file match.
_matches() {
    local path="$1"
    shift
    local entry
    for entry in "$@"; do
        case "$entry" in
            */) [ "${path#"$entry"}" != "$path" ] && return 0 ;;
            *)  [ "$path" = "$entry" ] && return 0 ;;
        esac
    done
    return 1
}

# _check_installed_version
# Fails when cf-liwe3-ng has commits on the copied paths that the liwe3
# installed here does not have.
_check_installed_version() {
    local source_id
    source_id="$(sed -n 's/^# Source: //p' "$MANIFEST" 2>/dev/null | head -1)"

    if [ -z "$source_id" ]; then
        echo "Warning: no $MANIFEST, cannot tell which cf-liwe3-ng version is installed here."
        echo "         Run scripts/liwe3-update.sh first, or check the diff in $DEST_REPO carefully."
        return 0
    fi

    if ! git -C "$DEST_REPO" cat-file -e "$source_id^{commit}" 2>/dev/null; then
        echo "Warning: the installed version ($source_id) is not a commit of $DEST_REPO."
        echo "         Check the diff in $DEST_REPO carefully."
        return 0
    fi

    local newer
    newer="$(git -C "$DEST_REPO" log --oneline "$source_id..HEAD" -- "${SOURCE_PATHS[@]}")"
    [ -z "$newer" ] && return 0

    echo "Error: $DEST_REPO has changes that the liwe3 installed here does not have:"
    echo "$newer" | sed 's/^/  /'
    echo "Copying now would undo them. Run scripts/liwe3-update.sh first (or use --force)."
    exit 1
}

# --- Guards ------------------------------------------------------------------

if [ ! -d "liwe3" ] || [ ! -d ".git" ]; then
    echo "Error: run this script from the root of the app (liwe3/ and .git not found)."
    exit 1
fi

if [ ! -d "$DEST_REPO/.git" ]; then
    echo "Error: $DEST_REPO is not a git repository."
    exit 1
fi

# Ensure the destination is up to date and has no pending changes
git -C "$DEST_REPO" pull
if [ -n "$(git -C "$DEST_REPO" status --porcelain)" ]; then
    echo "Error: $DEST_REPO has pending changes. Commit or stash them before running this script."
    exit 1
fi

[ $FORCE -eq 0 ] && _check_installed_version

# --- Exclusions ----------------------------------------------------------------

EXCLUDED=("${ALWAYS_EXCLUDED[@]}")
if [ -f "$EXCLUDE_FILE" ]; then
    while IFS= read -r line; do
        line="${line%%#*}"
        line="$(echo "$line" | sed 's/^[[:space:]]*//; s/[[:space:]]*$//')"
        [ -n "$line" ] && EXCLUDED+=("$line")
    done < "$EXCLUDE_FILE"
fi

# --- Copy the tracked files ------------------------------------------------------

copied=0
excluded=0

while IFS= read -r -d '' file; do
    if _matches "$file" "${EXCLUDED[@]}"; then
        excluded=$((excluded + 1))
        continue
    fi

    if [ $DRY_RUN -eq 1 ]; then
        echo "would copy: $file"
    else
        mkdir -p "$DEST_REPO/$(dirname "$file")"
        cp "$file" "$DEST_REPO/$file"
    fi
    copied=$((copied + 1))
done < <(git ls-files -z -- "${SOURCE_PATHS[@]}")

# --- Summary -------------------------------------------------------------------

echo
[ $DRY_RUN -eq 1 ] && echo "Dry run - no files were changed."
echo "Copied:   $copied"
echo "Excluded: $excluded"
echo "Review the changes with: git -C $DEST_REPO status"
