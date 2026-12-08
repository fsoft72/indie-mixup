#!/bin/bash

# stage-to-dev.sh - Copy the remote D1 databases of an environment (stage by default)
# into the local dev D1 databases.
#
# Everything is read from the wrangler config (wrangler.jsonc / wrangler.json):
#   - env.<env>.d1_databases   -> the remote databases to export (name + binding)
#   - top level d1_databases   -> the local database matching the same binding
#
# The tables defined in the remote export are dropped locally and re-created from it
# (other local tables are left alone: DB, DB_TEST and DB_AUDIT may share one local file). Only bindings defined both in env.<env> and at the top level are
# copied (e.g. DB, DB_AUDIT); bindings such as DB_TEST are left alone.
#
# Usage:
#   scripts/stage-to-dev.sh [options]
#
# Options:
#   --env <name>       Remote wrangler environment to copy from (default: stage)
#   --config <path>    Wrangler config file (default: app/backend/wrangler.jsonc, then wrangler.json)
#   --binding <name>   Copy only this binding (repeatable, default: all the common ones)
#   --yes              Do not ask for confirmation before wiping the local databases
#   -h, --help         Show this help message

set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Print an error message in red.
_print_error() {
	echo -e "${RED}ERROR: $1${NC}" >&2
}

# Print a success message in green.
_print_success() {
	echo -e "${GREEN}SUCCESS: $1${NC}"
}

# Print an informational message in yellow.
_print_info() {
	echo -e "${YELLOW}INFO: $1${NC}"
}

# Print usage help (the header comment of this file).
_print_help() {
	sed -n '3,/^$/p' "$0" | sed 's/^# \{0,1\}//'
}

# Parse a JSONC file (comments, trailing commas) and print it as plain JSON.
# Comment markers inside strings (e.g. "https://...") are preserved.
_jsonc_to_json() {
	node -e '
		const src = require( "fs" ).readFileSync( process.argv[ 1 ], "utf8" );
		let out = "";
		let i = 0;
		while ( i < src.length ) {
			const c = src[ i ];
			if ( c === "\"" ) {
				let j = i + 1;
				while ( src[ j ] !== "\"" ) j += src[ j ] === "\\" ? 2 : 1;
				out += src.slice( i, j + 1 );
				i = j + 1;
			} else if ( c === "/" && src[ i + 1 ] === "/" ) {
				while ( i < src.length && src[ i ] !== "\n" ) i++;
			} else if ( c === "/" && src[ i + 1 ] === "*" ) {
				i = src.indexOf( "*/", i + 2 ) + 2;
			} else {
				out += c;
				i++;
			}
		}
		const json = out.replace( /,(\s*[}\]])/g, "$1" );
		process.stdout.write( JSON.stringify( JSON.parse( json ) ) );
	' "$1"
}

# --- Argument parsing -------------------------------------------------------

ENV_NAME="stage"
CONFIG=""
ASSUME_YES=0
ONLY_BINDINGS=()

while [ "$#" -gt 0 ]; do
	case "$1" in
		--env) ENV_NAME="${2:?--env needs a value}"; shift 2 ;;
		--config) CONFIG="${2:?--config needs a value}"; shift 2 ;;
		--binding) ONLY_BINDINGS+=( "${2:?--binding needs a value}" ); shift 2 ;;
		--yes) ASSUME_YES=1; shift ;;
		-h|--help) _print_help; exit 0 ;;
		*) _print_error "Unknown option: $1"; _print_help; exit 1 ;;
	esac
done

# --- Preconditions ----------------------------------------------------------

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [ -z "$CONFIG" ]; then
	for CANDIDATE in "$REPO_ROOT/app/backend/wrangler.jsonc" "$REPO_ROOT/app/backend/wrangler.json"; do
		[ -f "$CANDIDATE" ] && CONFIG="$CANDIDATE" && break
	done
fi

[ -n "$CONFIG" ] && [ -f "$CONFIG" ] || { _print_error "No wrangler config found (use --config)"; exit 1; }

for CMD in node wrangler; do
	command -v "$CMD" > /dev/null || { _print_error "$CMD is not installed"; exit 1; }
done

WORKER_DIR="$(cd "$(dirname "$CONFIG")" && pwd)"
CONFIG_NAME="$(basename "$CONFIG")"

# --- Read the database mapping from the config ------------------------------

JSON="$(_jsonc_to_json "$CONFIG")"

# One line per binding: <binding>|<remote name>|<local name>
MAPPING="$(
	echo "$JSON" | ENV_NAME="$ENV_NAME" node -e '
		const cfg = JSON.parse( require( "fs" ).readFileSync( 0, "utf8" ) );
		const envName = process.env.ENV_NAME;
		const envCfg = ( cfg.env || {} )[ envName ];
		if ( !envCfg ) {
			console.error( `Environment "${envName}" not found in the wrangler config` );
			process.exit( 2 );
		}
		const local = Object.fromEntries( ( cfg.d1_databases || [] ).map( d => [ d.binding, d.database_name ] ) );
		for ( const remote of envCfg.d1_databases || [] ) {
			if ( !local[ remote.binding ] ) continue;
			console.log( `${remote.binding}|${remote.database_name}|${local[ remote.binding ]}` );
		}
	'
)" || { _print_error "Cannot read the database mapping from $CONFIG"; exit 1; }

# Keep only the requested bindings, if any
if [ "${#ONLY_BINDINGS[@]}" -gt 0 ]; then
	FILTERED=""
	for LINE in $MAPPING; do
		for B in "${ONLY_BINDINGS[@]}"; do
			[ "${LINE%%|*}" = "$B" ] && FILTERED+="$LINE"$'\n'
		done
	done
	MAPPING="${FILTERED%$'\n'}"
fi

[ -n "$MAPPING" ] || { _print_error "No database to copy for env \"$ENV_NAME\""; exit 1; }

echo "Config : $CONFIG"
echo "From   : env \"$ENV_NAME\" (remote)"
echo "To     : local dev"
echo ""
while IFS='|' read -r BINDING REMOTE LOCAL_DB; do
	echo "  $BINDING: $REMOTE (remote) -> $LOCAL_DB (local)"
done <<< "$MAPPING"
echo ""

if [ "$ASSUME_YES" -ne 1 ]; then
	read -r -p "The local databases above will be WIPED and replaced. Continue? [y/N] " ANSWER
	[[ "$ANSWER" =~ ^[yY]$ ]] || { echo "Aborted"; exit 1; }
fi

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

# --- Copy -------------------------------------------------------------------

# Make a dump safe to import into a local file that may be SHARED by several bindings
# (locally DB, DB_TEST and DB_AUDIT can all have database_id "local", i.e. one SQLite file):
#   - d1_migrations rows are merged (ids dropped, INSERT OR IGNORE) instead of overwritten
#   - the global "DELETE FROM sqlite_sequence" and the d1_migrations sequence are removed
# Args: <dump file>
_sanitize_dump() {
	sed -i \
		-e '/^DELETE FROM sqlite_sequence;/d' \
		-e "/^INSERT INTO \"sqlite_sequence\" (\"name\",\"seq\") VALUES('d1_migrations'/d" \
		-e 's/^INSERT INTO "d1_migrations" ("id","name","applied_at") VALUES([0-9]*,/INSERT OR IGNORE INTO "d1_migrations" ("name","applied_at") VALUES(/' \
		"$1"
}

# Drop from the local database ONLY the views and tables defined in the dump, so that
# tables of other bindings living in the same local file are left alone.
# d1_migrations is never dropped (it is merged by the import).
# Args: <local database name> <dump file>
_wipe_local() {
	local DB_NAME="$1"
	local DUMP_FILE="$2"
	local DROP_SQL="$TMP_DIR/drop-$DB_NAME.sql"

	{
		echo "PRAGMA defer_foreign_keys = true;"
		grep -oE '^CREATE VIEW( IF NOT EXISTS)? ["`]?[A-Za-z0-9_]+["`]?' "$DUMP_FILE" \
			| sed -E 's/^CREATE VIEW( IF NOT EXISTS)? ["`]?([A-Za-z0-9_]+)["`]?/DROP VIEW IF EXISTS "\2";/' || true
		grep -oE '^CREATE TABLE( IF NOT EXISTS)? ["`]?[A-Za-z0-9_]+["`]?' "$DUMP_FILE" \
			| sed -E 's/^CREATE TABLE( IF NOT EXISTS)? ["`]?([A-Za-z0-9_]+)["`]?/\2/' \
			| grep -vE '^(d1_migrations|sqlite_.*|_cf_.*)$' \
			| sed -E 's/^(.*)$/DROP TABLE IF EXISTS "\1";/' || true
	} > "$DROP_SQL"

	( cd "$WORKER_DIR" && wrangler d1 execute "$DB_NAME" --local --config "$CONFIG_NAME" --file "$DROP_SQL" > /dev/null )
}

while IFS='|' read -r BINDING REMOTE LOCAL_DB; do
	DUMP="$TMP_DIR/$BINDING.sql"

	_print_info "[$BINDING] exporting remote $REMOTE"
	( cd "$WORKER_DIR" && wrangler d1 export "$REMOTE" --remote --config "$CONFIG_NAME" --env "$ENV_NAME" --output "$DUMP" > /dev/null )
	[ -s "$DUMP" ] || { _print_error "[$BINDING] the export of $REMOTE is empty"; exit 1; }

	_sanitize_dump "$DUMP"

	_print_info "[$BINDING] wiping local $LOCAL_DB (only the tables of the dump)"
	_wipe_local "$LOCAL_DB" "$DUMP"

	_print_info "[$BINDING] importing into local $LOCAL_DB"
	( cd "$WORKER_DIR" && wrangler d1 execute "$LOCAL_DB" --local --config "$CONFIG_NAME" --file "$DUMP" > /dev/null )

	_print_success "[$BINDING] $REMOTE -> $LOCAL_DB"
done <<< "$MAPPING"

_print_success "Local databases are now a copy of \"$ENV_NAME\""
