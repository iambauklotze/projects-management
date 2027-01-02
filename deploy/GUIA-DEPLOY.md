# Deploy nativo do Magnetar Projects Management

Este guia publica o Magnetar Projects Management no Lightsail que já hospeda outro app Django. O caminho oficial de produção é este deploy nativo, sem Docker. Os arquivos Docker do repositório continuam no projeto, mas não são o procedimento deste servidor.

Não altere o usuário, o banco, os arquivos nem o bloco Nginx do outro app. O Magnetar usa o usuário `magnetar`, o banco `magnetar` e o site Nginx `magnetar`.

## Orçamento de memória

A máquina tem 2 vCPU e cerca de 1,9 GB de RAM, com swap de 1 GB. Estimativa conservadora com os dois apps no ar:

| Processo | RAM aproximada |
| --- | --- |
| Sistema, Nginx e SSH | 150–250 MB |
| PostgreSQL 16, os dois bancos | 150–250 MB |
| App já existente | 150–250 MB |
| Daphne do Magnetar, um processo | 120–180 MB |
| Redis do Magnetar, teto de 64 MB | até 64 MB |
| Build do frontend, só durante o deploy | pico de 300–400 MB |

Em regime, o Magnetar deve ficar perto de 200–250 MB. O build do Vite é o pico. Por isso o `publicar.sh` limita o heap do Node a 384 MB. Se o build falhar por memória, gere `frontend/dist` em outra máquina e envie a pasta.

Não suba um segundo worker. Um processo Daphne atende HTTP e WebSocket e cabe melhor neste servidor.

## 1. Usuário e pastas

```bash
sudo adduser --disabled-password --gecos "" magnetar
sudo mkdir -p /home/magnetar/app /var/backups/magnetar /run/magnetar
sudo chown -R magnetar:magnetar /home/magnetar /var/backups/magnetar
sudo usermod -aG magnetar www-data
```

O Nginx precisa ler o socket em `/run/magnetar/magnetar.sock`. Por isso `www-data` entra no grupo `magnetar`.

## 2. Código

No servidor, como `magnetar`:

```bash
sudo -u magnetar -H bash
git clone --bare URL_DO_REPOSITORIO /home/magnetar/magnetar.git
git clone /home/magnetar/magnetar.git /home/magnetar/app
```

No computador de trabalho, adicione o remoto e envie `main`:

```bash
git remote add producao USUARIO@SERVIDOR:/home/magnetar/magnetar.git
git push producao main
```

O fluxo de publicação é o `deploy/publicar.sh`, no mesmo espírito do outro app: atualiza `main`, instala, migra e reinicia. Não use `seed_demo` em produção.

## 3. Ambiente

```bash
sudo -u magnetar cp /home/magnetar/app/deploy/env.producao.exemplo /home/magnetar/app/.env
python3 -c "import secrets; print(secrets.token_urlsafe(64))"
```

Edite `/home/magnetar/app/.env`:

- troque `MAGNETAR_DOMAIN` pelo domínio real
- cole a chave gerada em `DJANGO_SECRET_KEY`
- troque `TROQUE_ESTA_SENHA` pela senha do banco
- mantenha `DJANGO_DEBUG=false` e `DJANGO_SECURE_SSL=true` depois do HTTPS

`chmod 600 /home/magnetar/app/.env`

## 4. PostgreSQL

```bash
sudo -u postgres psql <<'SQL'
CREATE ROLE magnetar LOGIN PASSWORD 'TROQUE_ESTA_SENHA';
CREATE DATABASE magnetar OWNER magnetar;
SQL
```

A senha precisa ser a mesma do `DATABASE_URL`. Não use o banco do outro app.

## 5. Redis

O Redis ainda não está instalado. Instale e prenda em localhost:

```bash
sudo apt update
sudo apt install -y redis-server
sudo sed -i 's/^supervised no/supervised systemd/' /etc/redis/redis.conf
sudo sed -i 's/^bind .*/bind 127.0.0.1 ::1/' /etc/redis/redis.conf
```

Acrescente ou ajuste em `/etc/redis/redis.conf`:

```
protected-mode yes
maxmemory 64mb
maxmemory-policy allkeys-lru
```

```bash
sudo systemctl enable --now redis-server
redis-cli ping
```

O Magnetar usa o banco Redis `1` (`REDIS_URL=redis://127.0.0.1:6379/1`). Com `REDIS_URL` definido, o Channels e o cache usam Redis. Sem essa variável, o app cairia na camada em memória, que não serve para produção.

## 6. Python, Node e primeira subida

```bash
sudo apt install -y python3.12-venv
sudo -u magnetar python3.12 -m venv /home/magnetar/app/backend/.venv
```

Node 22 é o caminho mais simples para o build no próprio servidor. Se ainda não existir:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
```

Se preferir não instalar Node no servidor, gere o frontend em outra máquina com `npm ci && npm run build` e envie `frontend/dist`.

Primeira publicação, ainda sem reiniciar se o serviço não existir:

```bash
sudo -u magnetar bash -lc 'cd /home/magnetar/app && backend/.venv/bin/pip install -r backend/requirements.txt'
sudo -u magnetar bash -lc 'cd /home/magnetar/app/frontend && npm ci && npm run build'
sudo -u magnetar bash -lc 'cd /home/magnetar/app/backend && .venv/bin/python manage.py collectstatic --noinput && .venv/bin/python manage.py migrate --noinput'
sudo -u magnetar bash -lc 'cd /home/magnetar/app/backend && .venv/bin/python manage.py createsuperuser'
```

Crie o usuário real. Não rode `seed_demo`.

## 7. systemd

```bash
sudo cp /home/magnetar/app/deploy/magnetar.service /etc/systemd/system/magnetar.service
sudo systemctl daemon-reload
sudo systemctl enable --now magnetar.service
sudo systemctl status magnetar.service
```

O serviço escuta em `/run/magnetar/magnetar.sock`, como usuário `magnetar`.

Para o `publicar.sh` reiniciar o serviço, permita só esse comando:

```bash
echo 'magnetar ALL=(root) NOPASSWD: /bin/systemctl restart magnetar.service, /bin/systemctl status magnetar.service' | sudo tee /etc/sudoers.d/magnetar
sudo chmod 440 /etc/sudoers.d/magnetar
```

## 8. Nginx

```bash
sudo sed 's/MAGNETAR_DOMAIN/dominio-real/g' /home/magnetar/app/deploy/nginx-magnetar.conf | sudo tee /etc/nginx/sites-available/magnetar
sudo ln -s /etc/nginx/sites-available/magnetar /etc/nginx/sites-enabled/magnetar
sudo nginx -t
sudo systemctl reload nginx
```

O arquivo recusa o `www` e redireciona para o domínio principal. `/api/`, `/admin/` e `/ws/` vão para o socket. O frontend sai de `frontend/dist`, com fallback de SPA. Os estáticos do Django saem de `backend/staticfiles` com cache longo.

Não edite `sites-enabled/enxsol` nem `00-recusar-desconhecidos`.

## 9. DNS e HTTPS

No DNS do domínio novo, crie:

- registro `A` de `MAGNETAR_DOMAIN` para o IP público do Lightsail
- registro `A` ou `CNAME` de `www.MAGNETAR_DOMAIN` para o mesmo destino

Espere a propagação e emita o certificado:

```bash
sudo certbot --nginx -d dominio-real -d www.dominio-real
```

Depois do certificado, confirme que o `.env` tem `DJANGO_SECURE_SSL=true` e reinicie o Magnetar. O Django passa a confiar em `X-Forwarded-Proto`, exige cookie seguro e envia HSTS.

## 10. Backup

```bash
sudo cp /home/magnetar/app/deploy/magnetar-backup.service /etc/systemd/system/magnetar-backup.service
sudo cp /home/magnetar/app/deploy/magnetar-backup.timer /etc/systemd/system/magnetar-backup.timer
sudo systemctl daemon-reload
sudo systemctl enable --now magnetar-backup.timer
sudo systemctl start magnetar-backup.service
ls -l /var/backups/magnetar
```

O timer roda às 03:30, depois do backup do outro app. O comando `backup_db` grava dump custom do PostgreSQL e mantém 30 arquivos. A cópia com rclone está comentada no service. Se for usar, configure um remoto e uma pasta separados, por exemplo `gdrive-cripto:magnetar-backups`, sem reutilizar a pasta do outro app.

## 11. Checklist

- `curl -fsS https://dominio-real/api/health/` devolve `{"status":"ok"}`
- a tela de login abre em HTTPS
- o login do usuário real funciona
- o WebSocket do projeto conecta
- `systemctl status magnetar redis-server nginx postgresql` está ativo
- `systemctl list-timers` mostra `magnetar-backup.timer`
- o outro app continua respondendo no domínio dele

## 12. Atualizar

```bash
git push producao main
sudo -u magnetar /home/magnetar/app/deploy/publicar.sh
```

O script busca `main`, instala dependências, gera o frontend, coleta estáticos, migra, reinicia o serviço e confere `/api/health/`.

## 13. Rollback

```bash
sudo -u magnetar bash -lc 'cd /home/magnetar/app && git checkout COMMIT_ANTERIOR'
sudo -u magnetar /home/magnetar/app/deploy/publicar.sh
```

Se a migração nova for o problema, restaure o dump anterior antes de voltar o código:

```bash
sudo systemctl stop magnetar
sudo -u magnetar pg_restore --clean --if-exists --no-owner -d magnetar /var/backups/magnetar/magnetar-AAAAMMDD-HHMMSS.dump
sudo -u magnetar bash -lc 'cd /home/magnetar/app && git checkout COMMIT_ANTERIOR'
sudo systemctl start magnetar
```

Teste o restore em um banco descartável antes de precisar dele.
