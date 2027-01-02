#!/usr/bin/env bash
# Confere a sintaxe do bloco Nginx do Nexo sem alterar o servidor.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

sed 's/NEXO_DOMAIN/nexo.example/g' "$ROOT/deploy/nginx-nexo.conf" > "$TMP/nexo.conf"
mkdir -p "$TMP/html" "$TMP/static"
printf 'server { listen 80; return 404; }\n' > "$TMP/default.conf"

docker run --rm \
  -v "$TMP/nexo.conf:/etc/nginx/conf.d/nexo.conf:ro" \
  -v "$TMP/default.conf:/etc/nginx/conf.d/default.conf:ro" \
  nginx:1.27-alpine nginx -t
