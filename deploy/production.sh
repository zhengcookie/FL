#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
set -a
source ./production.env.sh
set +a
: "${DOMAIN:?}" "${SECRET_KEY:?}" "${JWT_SECRET_KEY:?}" "${CORS_ORIGINS:?}" "${STORAGE_DRIVER:?}"
: "${AUTH_COOKIE_DOMAIN:?}"
if [[ "$STORAGE_DRIVER" == r2 ]]; then
    : "${R2_ACCOUNT_ID:?}" "${R2_ACCESS_KEY_ID:?}" "${R2_SECRET_ACCESS_KEY:?}" "${R2_BUCKET:?}"
fi
case "${DB_MODE:?}" in
  external) : "${DATABASE_URL:?}" ;;
  docker) : "${DB_PASSWORD:?}" "${PG_VOLUME:?}" ;;
  *) echo "Invalid DB_MODE" >&2; exit 1 ;;
esac
export DEPLOY_PATH="$PWD" DEPLOY_ENVIRONMENT=production
export AUTH_COOKIE_SECURE=true R2_PUBLIC_DOMAIN="https://assets.$DOMAIN"
export IMAGE_TAG="$1" IMAGE_TAG_BACKEND="$2" IMAGE_TAG_FRONTEND="$3" IMAGE_TAG_WORKBENCH="${4:?missing workbench tag}"
unset REGISTRY_PROXY GITHUB_TOKEN BACKEND_IMAGE FRONTEND_IMAGE WORKBENCH_IMAGE
unset IMAGE_BACKEND IMAGE_FRONTEND IMAGE_WORKBENCH OPEN_SCHOOL_IMAGE
for image in "forklift-backend:$2" "forklift-frontend:$3" "forklift-workbench:${4:?}"; do
    docker image inspect "$image" >/dev/null
done
exec python3 deploy/deploy.py
