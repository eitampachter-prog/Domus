#!/usr/bin/env bash
# Points one Railway environment at a git branch and a Neon branch, and sets its variables.
#   scripts/railway-configure.sh <railway-environment> <neon-branch> <git-branch>
# Example: scripts/railway-configure.sh dev dev dev
# Needs the neon and railway CLIs, signed in, and `railway link` run in this folder.
# Secrets are read at run time and never printed or written to a file.
set -euo pipefail
RW_ENV="$1"; NEON_BRANCH="$2"; GIT_BRANCH="$3"

status="$(neon neon-auth status --branch "$NEON_BRANCH")"
auth_base="$(printf '%s\n' "$status" | sed -n 's/^ *Base URL: *//p')"
auth_jwks="$(printf '%s\n' "$status" | sed -n 's/^ *JWKS URL: *//p')"
db_url="$(neon connection-string "$NEON_BRANCH" --pooled)"
[ -n "$auth_base" ] && [ -n "$auth_jwks" ] && [ -n "$db_url" ] || { echo "could not read Neon values for branch $NEON_BRANCH" >&2; exit 1; }

# Keep the cookie secret if the environment already has one, so sessions survive a re-run.
if railway variables --service frontend --environment "$RW_ENV" --json 2>/dev/null | grep -q NEON_AUTH_COOKIE_SECRET; then
  secret_args=()
else
  secret_args=(--service-config frontend variables.NEON_AUTH_COOKIE_SECRET.value "$(node -e 'console.log(require("crypto").randomBytes(32).toString("base64"))')")
fi

railway environment edit --environment "$RW_ENV" --json --message "Configure $RW_ENV: git $GIT_BRANCH, Neon $NEON_BRANCH" \
  --service-config backend source.branch "$GIT_BRANCH" \
  --service-config backend variables.PORT.value 4000 \
  --service-config backend variables.DATABASE_URL.value "$db_url" \
  --service-config backend variables.NEON_AUTH_JWKS_URL.value "$auth_jwks" \
  --service-config frontend source.branch "$GIT_BRANCH" \
  --service-config frontend variables.NEON_AUTH_BASE_URL.value "$auth_base" \
  --service-config frontend variables.BACKEND_URL.value 'http://${{backend.RAILWAY_PRIVATE_DOMAIN}}:4000' \
  "${secret_args[@]}" </dev/null
echo "configured $RW_ENV: git branch $GIT_BRANCH, Neon branch $NEON_BRANCH"
