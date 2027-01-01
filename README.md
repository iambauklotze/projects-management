# Nexo

Aplicação web para gerenciar projetos acadêmicos, profissionais e pessoais. O dono do produto é Luiz Eduardo, desenvolvedor brasileiro aprendendo no caminho.

O Nexo junta o que costuma funcionar na gestão de projetos hoje — fluxo visível, prioridade, métricas reais, histórico — e deixa de fora o que costuma falhar. Os princípios estão em [`docs/principios.md`](docs/principios.md).

## Por que monorepo

`backend/` e `frontend/` vivem no mesmo repositório para versões, Compose e deploy ficarem sincronizados. Uma mudança de API e a tela que a consome entram juntas; o VPS sobe o conjunto com um único `docker compose`.

## Arquitetura

| Camada | Tecnologia |
| --- | --- |
| API | Python 3.12, Django 5.2 LTS, Django REST Framework |
| Tempo real | Django Channels + Redis, ASGI (Daphne em dev; Gunicorn com workers Uvicorn em produção) |
| Banco | PostgreSQL 16 |
| Interface | React 19, Vite, TypeScript, Tailwind CSS 4 |
| Borda | Nginx serve o frontend e encaminha `/api`, `/admin`, `/static` e `/ws` |

Autenticação por sessão (cookie HttpOnly + CSRF). Cada usuário vê só os projetos em que participa. No MVP o participante é o dono; `ProjectMembership` já deixa papéis prontos para depois.

```
navegador → nginx (prod) ou Vite (dev)
              ├─ /api, /admin, /static → Django
              └─ /ws/projects/<id>/ → Channels (Redis)
PostgreSQL ← Django
```

## Como rodar com Docker

Pré-requisitos: Docker e Docker Compose.

```bash
cp .env.example .env
# Ajuste senhas e DJANGO_SECRET_KEY no .env
docker compose up --build
```

- Interface: http://localhost:5173
- API: http://localhost:8000/api/health/
- Admin: http://localhost:8000/admin/

O backend aplica migrações e cria o usuário inicial definido em `DJANGO_SUPERUSER_*`. Com o `.env.example`, entre com usuário `luiz` e a senha que você colocou em `DJANGO_SUPERUSER_PASSWORD`.

Para parar: `docker compose down`. Os dados do Postgres ficam no volume `postgres_data`.

## Testes

Backend (API, permissões, login e WebSocket):

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
pytest
```

Os testes usam SQLite e canais em memória; o app em si usa PostgreSQL e Redis.

Frontend:

```bash
cd frontend
npm install
npm run lint
npm run typecheck
npm run build
```

## Deploy no VPS

O alvo é o seu próprio servidor com Docker, não uma hospedagem da Grok Build.

1. Instale Docker e Compose no VPS.
2. Clone o repositório e crie o `.env` de produção:
   - `DJANGO_DEBUG=false`
   - `DJANGO_SECRET_KEY` longa e aleatória
   - `DJANGO_ALLOWED_HOSTS` com o domínio
   - `DJANGO_CSRF_TRUSTED_ORIGINS` e, se precisar, CORS com `https://seu-dominio`
   - `DJANGO_SECURE_SSL=true` quando houver HTTPS (recomendado atrás de Caddy, Traefik ou Nginx com certificado)
   - senhas fortes para Postgres e para o usuário inicial
3. Suba a pilha de produção:

```bash
docker compose -f docker-compose.prod.yml up --build -d
```

O Nginx escuta a porta 80, serve o frontend compilado e faz proxy de `/api` e `/ws`. Coloque HTTPS na frente (Let’s Encrypt) e só então ligue `DJANGO_SECURE_SSL`.

Atualizar: `git pull` e `docker compose -f docker-compose.prod.yml up --build -d`.

## O que este marco já faz

- Login com limite de tentativas
- Painel de projetos com filtro por categoria e barra de progresso
- Quadro Kanban com arrastar e soltar, limite de WIP e atualização ao vivo
- Detalhe da tarefa com checklist e dependências
- Histórico do projeto e métricas de fluxo (progresso, lead time, cycle time, throughput)
- API REST com CRUD, filtros e Django Admin
- Trilha de auditoria somente leitura

## Próximos passos

1. Membros e papéis no projeto (hoje só o dono).
2. Telas para objetivos, marcos, riscos, ciclos e retrospectivas — o modelo e a API já existem.
3. Paleta de comandos e atalhos de teclado.
4. HTTPS no VPS e backup automático do Postgres.
5. Convites e permissões mais finas, sem inflar a configuração.

## Licença

MIT. Veja [`LICENSE`](LICENSE).
