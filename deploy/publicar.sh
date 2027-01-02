#!/usr/bin/env bash
# Publica o Nexo no servidor. Rode como o usuário nexo, a partir de /home/nexo/app.
# Não mexe no outro app, no banco dele nem no bloco Nginx dele.
set -euo pipefail

APP_DIR="${NEXO_APP_DIR:-/home/nexo/app}"
cd "$APP_DIR"

if [[ ! -f .env ]]; then
  echo "Falta $APP_DIR/.env. Copie deploy/env.producao.exemplo e ajuste." >&2
  exit 1
fi

echo "Atualizando o código..."
git fetch origin main
git checkout main
git pull --ff-only origin main

echo "Instalando dependências do backend..."
backend/.venv/bin/pip install -r backend/requirements.txt

if command -v npm >/dev/null 2>&1; then
  echo "Gerando o frontend..."
  (
    cd frontend
    export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=384}"
    npm ci
    npm run build
  )
elif [[ -f frontend/dist/index.html ]]; then
  echo "Node não está disponível. Usando frontend/dist já existente."
else
  echo "Não há Node nem frontend/dist. Instale o Node 22 ou envie o dist gerado em outra máquina." >&2
  exit 1
fi

echo "Coletando estáticos e aplicando migrações..."
(
  cd backend
  .venv/bin/python manage.py collectstatic --noinput
  .venv/bin/python manage.py migrate --noinput
)

echo "Reiniciando o serviço..."
sudo systemctl restart nexo.service

echo "Checando /api/health/..."
HEALTH_HOST="${NEXO_HEALTH_HOST:-$(awk -F= '/^DJANGO_ALLOWED_HOSTS=/{print $2}' .env | cut -d, -f1)}"
for _ in 1 2 3 4 5; do
  if curl -fsS --unix-socket /run/nexo/nexo.sock -H "Host: ${HEALTH_HOST}" http://localhost/api/health/ | grep -q '"status": "ok"'; then
    echo "Nexo publicado."
    exit 0
  fi
  sleep 1
done

echo "O serviço subiu, mas /api/health/ não respondeu." >&2
exit 1
