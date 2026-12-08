#!/bin/bash

# rt.sh - Runs restest with the credentials of the chosen environment.
#
# Usage: ./scripts/rt.sh [--playground | --stage] FILE.json [restest options]
#   (default)     local worker, credentials from app/backend/.dev.vars
#   --playground  local playground worker, credentials from playground/backend/.dev.vars
#   --stage       remote stage worker. app/backend/.dev.vars.stage (git ignored) holds the
#                 stage admin credentials and the worker URL:
#                   SYSTEM_ADMIN_USERNAME=...
#                   SYSTEM_ADMIN_PASSWORD=...
#                   STAGE_BASE_URL=https://<worker>.<account>.workers.dev

if [ ! -f "package.json" ]; then
    echo "run this script from the root of the project"
    exit 1
fi

ENV_CF="./app/backend/.dev.vars"
STAGE_ENV_CF="./app/backend/.dev.vars.stage"
ARGS=()

# Prints the value of KEY from an env file (KEY=value, optional quotes)
_env_value() {
    sed -n "s/^[[:space:]]*$2[[:space:]]*=[[:space:]]*//p" "$1" | tail -1 | sed 's/^["'\'']//; s/["'\'']$//'
}

for arg in "$@"; do
    if [ "$arg" = "--playground" ]; then
        ENV_CF="./playground/backend/.dev.vars"
    elif [ "$arg" = "--stage" ]; then
        if [ ! -f "$STAGE_ENV_CF" ]; then
            echo "missing $STAGE_ENV_CF: create it with SYSTEM_ADMIN_USERNAME, SYSTEM_ADMIN_PASSWORD and STAGE_BASE_URL of stage"
            exit 1
        fi

        STAGE_BASE_URL="$(_env_value "$STAGE_ENV_CF" STAGE_BASE_URL)"
        if [ -z "$STAGE_BASE_URL" ]; then
            echo "missing STAGE_BASE_URL in $STAGE_ENV_CF (e.g. STAGE_BASE_URL=https://<worker>.<account>.workers.dev)"
            exit 1
        fi

        ENV_CF="$STAGE_ENV_CF"
        ARGS+=("--base-url" "$STAGE_BASE_URL")
        echo "*** STAGE: $STAGE_BASE_URL ***"
    else
        ARGS+=("$arg")
    fi
done

source ~/data/opt/pyenv/bin/activate

restest "${ARGS[@]}" --log /ramdisk/restest.log --log-clean --env-cf "$ENV_CF"
