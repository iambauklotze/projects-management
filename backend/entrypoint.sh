#!/bin/sh
set -eu

echo "Aplicando migrações..."
python manage.py migrate --noinput

echo "Coletando arquivos estáticos..."
python manage.py collectstatic --noinput

echo "Garantindo usuário inicial..."
python manage.py ensure_superuser

exec "$@"
