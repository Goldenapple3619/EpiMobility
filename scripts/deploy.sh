#!/usr/bin/env bash
# Server-side deploy script. Runs on the VPS, normally invoked over SSH by the GitHub Actions
# "Deploy" workflow, but it can be run by hand too:
#
#   IMAGE_TAG=<git-sha> ./scripts/deploy.sh
#
# What it does:
#   1. (optional) logs in to GHCR with a token read from stdin
#   2. pulls the api + web images for IMAGE_TAG
#   3. starts the stack and waits until every container reports "healthy"
#   4. if the new version does not become healthy, automatically restores the previous tag
#   5. removes old images of this project
#
# Environment:
#   IMAGE_TAG     (required) image tag to deploy: a commit SHA, or "latest"
#   IMAGE_PREFIX  image repository prefix, default ghcr.io/goldenapple3619/epimobility
#   GHCR_USER     if set, `docker login ghcr.io` is done with the token piped on stdin
#   WAIT_TIMEOUT  seconds to wait for healthy containers (default 180)
set -euo pipefail

cd "$(dirname "$0")/.."

log() { printf '[deploy %s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }
die() { printf '[deploy] ERROR: %s\n' "$*" >&2; exit 1; }

: "${IMAGE_TAG:?IMAGE_TAG is required (commit SHA or 'latest')}"
IMAGE_PREFIX="${IMAGE_PREFIX:-ghcr.io/goldenapple3619/epimobility}"
WAIT_TIMEOUT="${WAIT_TIMEOUT:-180}"
export IMAGE_PREFIX IMAGE_TAG

STATE_FILE=".deployed_tag"
PREV_TAG="$(cat "$STATE_FILE" 2>/dev/null || true)"

compose() { docker compose -f docker-compose.yml -f docker-compose.prod.yml "$@"; }

# ---- Pre-flight ---------------------------------------------------------------------------------
[[ -f .env ]] || die ".env not found in $(pwd). Copy .env.example to .env and fill it in (see doc/DEPLOYMENT.md)."
docker network inspect caddy_proxy >/dev/null 2>&1 \
  || die "Docker network 'caddy_proxy' does not exist. Start your Caddy stack first (or: docker network create caddy_proxy)."

# ---- Registry login (token comes from stdin, is never written to a file by this script) ---------
if [[ -n "${GHCR_USER:-}" ]]; then
  log "Logging in to ghcr.io as ${GHCR_USER}"
  docker login ghcr.io -u "$GHCR_USER" --password-stdin >/dev/null
  trap 'docker logout ghcr.io >/dev/null 2>&1 || true' EXIT
fi
exec </dev/null   # nothing below needs stdin

# ---- Deploy -------------------------------------------------------------------------------------
log "Deploying tag '${IMAGE_TAG}' (previous: '${PREV_TAG:-none}')"
# Only pull our own images: never silently upgrade the postgres image during an app deploy.
compose pull api web

if compose up -d --no-build --remove-orphans --wait --wait-timeout "$WAIT_TIMEOUT"; then
  echo "$IMAGE_TAG" > "$STATE_FILE"
  log "Deployment healthy."
else
  log "New version did NOT become healthy. Recent logs:"
  compose ps || true
  compose logs --tail=60 api web || true

  if [[ -n "$PREV_TAG" && "$PREV_TAG" != "$IMAGE_TAG" ]]; then
    log "Rolling back to '${PREV_TAG}'"
    if IMAGE_TAG="$PREV_TAG" compose up -d --no-build --remove-orphans --wait --wait-timeout "$WAIT_TIMEOUT"; then
      log "Rollback to '${PREV_TAG}' succeeded."
    else
      log "Rollback ALSO failed: manual intervention needed."
    fi
  else
    log "No previous version to roll back to."
  fi
  exit 1
fi

# ---- Cleanup: keep the running tag and the previous one (for fast rollback) ---------------------
for svc in api web; do
  repo="${IMAGE_PREFIX}-${svc}"
  docker image ls "$repo" --format '{{.Tag}}' \
    | grep -vxF -e "$IMAGE_TAG" -e "${PREV_TAG:-__none__}" -e latest -e '<none>' \
    | while read -r tag; do docker rmi "${repo}:${tag}" >/dev/null 2>&1 || true; done || true
done
docker image prune -f >/dev/null 2>&1 || true

log "Done."
