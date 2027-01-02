# Deploy nativo do Nexo

Este guia publica o Nexo no Lightsail que já hospeda outro app Django. O caminho oficial de produção é este deploy nativo, sem Docker. Os arquivos Docker do repositório continuam no projeto, mas não são o procedimento deste servidor.

Não altere o usuário, o banco, os arquivos nem o bloco Nginx do outro app. O Nexo usa o usuário `nexo`, o banco `nexo` e o site Nginx `nexo`.

## Orçamento de memória

A máquina tem 2 vCPU e cerca de 1,9 GB de RAM, com swap de 1 GB. Estimativa conservadora com os dois apps no ar:

| Processo | RAM aproximada |
| --- | --- |
| Sistema, Nginx e SSH | 150–250 MB |
| PostgreSQL 16, os dois bancos | 150–250 MB |
| App já existente | 150–250 MB |
| Daphne do Nexo, um processo | 120–180 MB |
| Redis do Nexo, teto de 64 MB | até 64 MB |
| Build do frontend, só durante o deploy | pico de 300–400 MB |

Em regime, o Nexo deve ficar perto de 200–250 MB. O build do Vite é o pico. Por isso o `publicar.sh` limita o heap do Node a 384 MB. Se o build falhar por memória, gere `frontend/dist` em outra máquina e envie a pasta.

Não suba um segundo worker. Um processo Daphne atende HTTP e WebSocket e cabe melhor neste servidor.

## 1. Usuário e pastas

```bash
sudo adduser --disabled-password --gecos "" nexo
sudo mkdir -p /home/nexo/app /var/backups/nexo /run/nexo
sudo chown -R nexo:nexo /home/nexo /var/backups/nexo
sudo usermod -aG nexo www-data
```

O Nginx precisa ler o socket em `/run/nexo/nexo.sock`. Por isso `www-data` entra no grupo `nexo`.

## 2. Código

No servidor, como `nexo`:

```bash
sudo -u nexo -H bash
git clone --bare URL_DO_REPOSITORIO /home/nexo/nexo.git
git clone /home/nexo/nexo.git /home/nexo/app
```

No computador de trabalho, adicione o remoto e envie `main`:

```bash
git remote add producao USUARIO@SERVIDOR:/home/nexo/nexo.git
git push producao main
```

O fluxo de publicação é o `deploy/publicar.sh`, no mesmo espírito do outro app: atualiza `main`, instala, migra e reinicia. Não use `seed_demo` em produção.

## 3. Ambiente

```bash
sudo -u nexo cp /home/nexo/app/deploy/env.producao.exemplo /home/nexo/app/.env
python3 -c "import secrets; print(secrets.token_urlsafe(64))"
```

Edite `/home/nexo/app/.env`:

- troque `NEXO_DOMAIN` pelo domínio real
- cole a chave gerada em `DJANGO_SECRET_KEY`
- troque `TROQUE_ESTA_SENHA` pela senha do banco
- mantenha `DJANGO_DEBUG=false` e `DJANGO_SECURE_SSL=true` depois do HTTPS

`chmod 600 /home/nexo/app/.env`

## 4. PostgreSQL

```bash
sudo -u postgres psql <<'SQL'
CREATE ROLE nexo LOGIN PASSWORD 'TROQUE_ESTA_SENHA';
CREATE DATABASE nexo OWNER nexo;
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

O Nexo usa o banco Redis `1` (`REDIS_URL=redis://127.0.0.1:6379/1`). Com `REDIS_URL` definido, o Channels e o cache usam Redis. Sem essa variável, o app cairia na camada em memória, que não serve para produção.

## 6. Python, Node e primeira subida

```bash
sudo apt install -y python3.12-venv
sudo -u nexo python3.12 -m venv /home/nexo/app/backend/.venv
```

Node 22 é o caminho mais simples para o build no próprio servidor. Se ainda não existir:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
```

Se preferir não instalar Node no servidor, gere o frontend em outra máquina com `npm ci && npm run build` e envie `frontend/dist`.

Primeira publicação, ainda sem reiniciar se o serviço não existir:

```bash
sudo -u nexo bash -lc 'cd /home/nexo/app && backend/.venv/bin/pip install -r backend/requirements.txt'
sudo -u nexo bash -lc 'cd /home/nexo/app/frontend && npm ci && npm run build'
sudo -u nexo bash -lc 'cd /home/nexo/app/backend && .venv/bin/python manage.py collectstatic --noinput && .venv/bin/python manage.py migrate --noinput'
sudo -u nexo bash -lc 'cd /home/nexo/app/backend && .venv/bin/python manage.py createsuperuser'
```

Crie o usuário real. Não rode `seed_demo`.

## 7. systemd

```bash
sudo cp /home/nexo/app/deploy/nexo.service /etc/systemd/system/nexo.service
sudo systemctl daemon-reload
sudo systemctl enable --now nexo.service
sudo systemctl status nexo.service
```

O serviço escuta em `/run/nexo/nexo.sock`, como usuário `nexo`.

Para o `publicar.sh` reiniciar o serviço, permita só esse comando:

```bash
echo 'nexo ALL=(root) NOPASSWD: /bin/systemctl restart nexo.service, /bin/systemctl status nexo.service' | sudo tee /etc/sudoers.d/nexo
sudo chmod 440 /etc/sudoers.d/nexo
```

## 8. Nginx

```bash
sudo sed 's/NEXO_DOMAIN/dominio-real/g' /home/nexo/app/deploy/nginx-nexo.conf | sudo tee /etc/nginx/sites-available/nexo
sudo ln -s /etc/nginx/sites-available/nexo /etc/nginx/sites-enabled/nexo
sudo nginx -t
sudo systemctl reload nginx
```

O arquivo recusa o `www` e redireciona para o domínio principal. `/api/`, `/admin/` e `/ws/` vão para o socket. O frontend sai de `frontend/dist`, com fallback de SPA. Os estáticos do Django saem de `backend/staticfiles` com cache longo.

Não edite `sites-enabled/enxsol` nem `00-recusar-desconhecidos`.

## 9. DNS e HTTPS

No DNS do domínio novo, crie:

- registro `A` de `NEXO_DOMAIN` para o IP público do Lightsail
- registro `A` ou `CNAME` de `www.NEXO_DOMAIN` para o mesmo destino

Espere a propagação e emita o certificado:

```bash
sudo certbot --nginx -d dominio-real -d www.dominio-real
```

Depois do certificado, confirme que o `.env` tem `DJANGO_SECURE_SSL=true` e reinicie o Nexo. O Django passa a confiar em `X-Forwarded-Proto`, exige cookie seguro e envia HSTS.

## 10. Backup

```bash
sudo cp /home/nexo/app/deploy/nexo-backup.service /etc/systemd/system/nexo-backup.service
sudo cp /home/nexo/app/deploy/nexo-backup.timer /etc/systemd/system/nexo-backup.timer
sudo systemctl daemon-reload
sudo systemctl enable --now nexo-backup.timer
sudo systemctl start nexo-backup.service
ls -l /var/backups/nexo
```

O timer roda às 03:30, depois do backup do outro app. O comando `backup_db` grava dump custom do PostgreSQL e mantém 30 arquivos. A cópia com rclone está comentada no service. Se for usar, configure um remoto e uma pasta separados, por exemplo `gdrive-cripto:nexo-backups`, sem reutilizar a pasta do outro app.

## 11. Checklist

- `curl -fsS https://dominio-real/api/health/` devolve `{"status":"ok"}`
- a tela de login abre em HTTPS
- o login do usuário real funciona
- o WebSocket do projeto conecta
- `systemctl status nexo redis-server nginx postgresql` está ativo
- `systemctl list-timers` mostra `nexo-backup.timer`
- o outro app continua respondendo no domínio dele

## 12. Atualizar

```bash
git push producao main
sudo -u nexo /home/nexo/app/deploy/publicar.sh
```

O script busca `main`, instala dependências, gera o frontend, coleta estáticos, migra, reinicia o serviço e confere `/api/health/`.

## 13. Rollback

```bash
sudo -u nexo bash -lc 'cd /home/nexo/app && git checkout COMMIT_ANTERIOR'
sudo -u nexo /home/nexo/app/deploy/publicar.sh
```

Se a migração nova for o problema, restaure o dump anterior antes de voltar o código:

```bash
sudo systemctl stop nexo
sudo -u nexo pg_restore --clean --if-exists --no-owner -d nexo /var/backups/nexo/nexo-AAAAMMDD-HHMMSS.dump
sudo -u nexo bash -lc 'cd /home/nexo/app && git checkout COMMIT_ANTERIOR'
sudo systemctl start nexo
```

Teste o restore em um banco descartável antes de precisar dele.
