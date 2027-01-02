#!/usr/bin/env bash
# Confere a sintaxe do bloco Nginx do Magnetar sem alterar o servidor.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

sed 's/MAGNETAR_DOMAIN/magnetar.example/g' "$ROOT/deploy/nginx-magnetar.conf" > "$TMP/magnetar.conf"
mkdir -p "$TMP/html" "$TMP/static"
printf 'server { listen 80; return 404; }\n' > "$TMP/default.conf"

docker run --rm \
  -v "$TMP/magnetar.conf:/etc/nginx/conf.d/magnetar.conf:ro" \
  -v "$TMP/default.conf:/etc/nginx/conf.d/default.conf:ro" \
  nginx:1.27-alpine nginx -t
