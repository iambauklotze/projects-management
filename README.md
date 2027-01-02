# Magnetar Projects Management

[![CI](https://github.com/iambauklotze/projects-management/actions/workflows/ci.yml/badge.svg)](https://github.com/iambauklotze/projects-management/actions/workflows/ci.yml)

Aplicação web para gerenciar projetos acadêmicos, profissionais e pessoais. O dono do produto é Luiz Eduardo, desenvolvedor brasileiro aprendendo no caminho.

O Magnetar junta o que costuma funcionar na gestão de projetos hoje — fluxo visível, prioridade, métricas reais, histórico — e deixa de fora o que costuma falhar. Os princípios estão em [`docs/principios.md`](docs/principios.md).

## Por que monorepo

`backend/` e `frontend/` vivem no mesmo repositório para versões e deploy ficarem sincronizados. Uma mudança de API e a tela que a consome entram juntas. O caminho oficial de produção é o deploy nativo em [`deploy/GUIA-DEPLOY.md`](deploy/GUIA-DEPLOY.md). Os arquivos Docker continuam no repositório, mas não são o procedimento do servidor.

## Arquitetura

| Camada | Tecnologia |
| --- | --- |
| API | Python 3.12, Django 5.2 LTS, Django REST Framework |
| Tempo real | Django Channels. No VPS: Redis. No notebook: camada em memória, um processo só |
| Banco | PostgreSQL 16 no VPS. SQLite no desenvolvimento local, se `DATABASE_URL` não estiver definido |
| Interface | React 19, Vite, TypeScript, Tailwind CSS 4. O sistema visual está em [`docs/design-system.md`](docs/design-system.md) |
| Borda | No VPS, Nginx serve o frontend e encaminha `/api`, `/admin`, `/static` e `/ws` |

Autenticação por sessão (cookie HttpOnly + CSRF). Cada usuário vê só os projetos em que participa. No MVP o participante é o dono; `ProjectMembership` já deixa papéis prontos para depois.

```
navegador → Vite (local) ou nginx (VPS)
              ├─ /api, /admin, /static → Django
              └─ /ws/projects/<id>/ → Channels
PostgreSQL (VPS) ou SQLite (local) ← Django
```

Docker fica reservado ao deploy no VPS. No notebook, rode backend e frontend direto no sistema.

## Rodar sem Docker (WSL2 Ubuntu)

O ambiente local previsto é o WSL2 com Ubuntu. O projeto fica em `~/programming/projects` dentro do WSL. Use o terminal bash do Ubuntu, não o PowerShell.

Pacotes do sistema:

```bash
sudo apt update
sudo apt install -y python3 python3-venv python3-pip
python3 --version   # 3.12 ou superior
```

O frontend precisa de Node.js 22 ou superior (`node --version`). O `nodejs` do apt do Ubuntu costuma ser antigo demais para o Vite 8. Instale o Node 22 LTS, por exemplo com o repositório NodeSource ou com `nvm`.

Na pasta do repositório:

```bash
cp .env.example .env
```

Abra o `.env` e confira:

- `DJANGO_DEBUG=true`
- `DATABASE_URL` e `REDIS_URL` comentados ou vazios (assim o backend usa SQLite e Channels em memória)

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

Se o projeto já existia de uma versão anterior, rode `migrate` de novo: a migração `0002` acrescenta início e ordem do backlog. O `seed_demo` pode ser executado outra vez para preencher datas, marco e dependência nos dados de teste.

```bash
python manage.py migrate
python manage.py seed_demo
```

O `runserver` sobe HTTP e WebSocket no mesmo processo, porque o Daphne está instalado. Alternativa equivalente:

```bash
daphne -b 127.0.0.1 -p 8000 config.asgi:application
```

Deixe esse terminal aberto. A API fica em http://127.0.0.1:8000/api/health/.

### Frontend

Em outro terminal bash, na pasta do repositório:

```bash
cd frontend
npm install
npm run dev
```

Abra http://localhost:5173 no navegador do Windows. O Vite encaminha `/api` e `/ws` para http://127.0.0.1:8000. No WSL2, `localhost` do Windows costuma alcançar o serviço que escuta no Ubuntu.

### Usuário de teste (somente local)

`python manage.py seed_demo` só funciona com `DJANGO_DEBUG=true`. Ele é idempotente: pode rodar de novo sem duplicar o projeto.

- Usuário: `teste`
- Senha: `teste-magnetar-123`

Esse usuário é marcado com o nome `TESTE` e cria o projeto `[TESTE] Projeto demo`. Não use essas credenciais no VPS.

### Usuário real

No WSL, com o ambiente virtual ativo:

```bash
cd backend
source .venv/bin/activate
python manage.py createsuperuser
```

No servidor, depois do deploy nativo:

```bash
cd /home/magnetar/app/backend
.venv/bin/python manage.py createsuperuser
```

### Remover o usuário de teste

Depois de criar o usuário real, apague o de teste. No admin (http://127.0.0.1:8000/admin/) ou no shell:

```bash
python manage.py shell -c "from django.contrib.auth import get_user_model; get_user_model().objects.filter(username='teste').delete()"
```

No VPS o `seed_demo` recusa rodar, porque `DJANGO_DEBUG=false`.

Nota opcional: no Windows nativo os mesmos passos valem, mas o venv ativa com `.\.venv\Scripts\Activate.ps1` e a cópia do `.env` é `Copy-Item .env.example .env`. O caminho suportado neste projeto é o WSL2.

## Docker no VPS

Pré-requisitos no servidor: Docker e Docker Compose.

```bash
cp .env.example .env
# Ajuste senhas, DJANGO_SECRET_KEY e DJANGO_DEBUG=false
docker compose -f docker-compose.prod.yml up --build -d
```

O Compose injeta `DATABASE_URL` e `REDIS_URL` apontando para os serviços `db` e `redis`. O arquivo `.env` de produção precisa de `POSTGRES_PASSWORD` forte.

O Nginx escuta a porta 80. Coloque HTTPS na frente (Let’s Encrypt) e só então ligue `DJANGO_SECURE_SSL=true`.

Atualizar: `git pull` e `docker compose -f docker-compose.prod.yml up --build -d`.

## Testes

Backend (API, permissões, login, WebSocket e seed):

```bash
cd backend
source .venv/bin/activate
pytest
```

Sem `DATABASE_URL`, os testes usam SQLite em memória e canais em memória. O CI do GitHub Actions roda a mesma suíte contra PostgreSQL 16, como em produção.

O workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) dispara em push e pull request: backend com Postgres, `makemigrations --check` e `pytest`; frontend com lint, typecheck e build.

Frontend:

```bash
cd frontend
npm install
npm run lint
npm run typecheck
npm run build
```

## Deploy no VPS

O caminho oficial é o deploy nativo, sem Docker, descrito em [`deploy/GUIA-DEPLOY.md`](deploy/GUIA-DEPLOY.md). A seção abaixo permanece só como alternativa com Compose.

O alvo é o seu próprio servidor, não uma hospedagem da Grok Build.

1. Instale Docker e Compose no VPS.
2. Clone o repositório e crie o `.env` de produção:
   - `DJANGO_DEBUG=false`
   - `DJANGO_SECRET_KEY` longa e aleatória
   - `DJANGO_ALLOWED_HOSTS` com o domínio
   - `DJANGO_CSRF_TRUSTED_ORIGINS` e, se precisar, CORS com `https://seu-dominio`
   - `DJANGO_SECURE_SSL=true` quando houver HTTPS (recomendado atrás de Caddy, Traefik ou Nginx com certificado)
   - senha forte para o Postgres
3. Suba a pilha de produção com o comando da seção anterior.
4. Crie o usuário real com `createsuperuser` via `docker compose exec`.

## O que este marco já faz

- Login com limite de tentativas
- Painel de projetos com filtro por categoria e barra de progresso
- Quadro Kanban com arrastar e soltar, limite de WIP e atualização ao vivo
- Visões Lista, Linha do tempo e Calendário sobre as mesmas tarefas, com a última visão lembrada por projeto
- Calendário de prazos no painel, com todos os projetos
- Metas OKR com resultados-chave, progresso derivado e confiança
- Painel de saúde por projeto e resumo no painel principal, com a regra explicada na interface
- Registro de riscos com matriz e exposição, ciclos opcionais e retrospectivas com lições aprendidas
- Detalhe da tarefa com checklist e dependências
- Histórico do projeto e métricas de fluxo (progresso, lead time, cycle time, throughput)
- API REST com CRUD, filtros e Django Admin
- Trilha de auditoria somente leitura
- Modo local sem Docker (SQLite + Channels em memória) e modo VPS com Postgres + Redis

## Próximos passos

1. Membros e papéis no projeto (hoje só o dono).
2. Telas para riscos, ciclos e retrospectivas — o modelo e a API já existem.
3. Paleta de comandos e atalhos de teclado.
4. HTTPS e backup já estão no guia de deploy nativo.
5. Convites e permissões mais finas, sem inflar a configuração.

## Licença

MIT. Veja [`LICENSE`](LICENSE).
