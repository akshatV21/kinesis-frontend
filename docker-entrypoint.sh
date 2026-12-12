#!/bin/sh
set -eu

export PORT="${PORT:-80}"
BACKEND_URL="${BACKEND_URL:-http://localhost:8080}"

case "$BACKEND_URL" in
  http://*|https://*) ;;
  *) BACKEND_URL="http://${BACKEND_URL}" ;;
esac
export BACKEND_URL="${BACKEND_URL%/}"

if [ -z "${NGINX_RESOLVER:-}" ]; then
  NS="$(awk '/^nameserver[ \t]+/{print $2; exit}' /etc/resolv.conf 2>/dev/null || true)"
  NS="${NS%%\%*}"
  case "$NS" in
    "") NGINX_RESOLVER="127.0.0.11" ;;
    \[*\]) NGINX_RESOLVER="$NS" ;;
    *:*) NGINX_RESOLVER="[$NS]" ;;
    *) NGINX_RESOLVER="$NS" ;;
  esac
  export NGINX_RESOLVER
fi

envsubst '${PORT} ${BACKEND_URL} ${NGINX_RESOLVER}' \
  < /etc/nginx/templates/default.conf.template \
  > /etc/nginx/conf.d/default.conf

exec nginx -g 'daemon off;'
