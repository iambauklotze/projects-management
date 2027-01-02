# Princípios de produto do Magnetar Projects Management

Este documento registra o que o Magnetar escolhe manter, o que evita e por quê. A fundação do código já aponta para estes princípios, mesmo quando a primeira interface ainda cobre só o núcleo.

## O que mantemos

**Híbrido e flexível.** Cada projeto pode viver em fluxo contínuo (Kanban) e, se fizer sentido, ligar ciclos curtos. Não há um ritual obrigatório.

**Kanban com fluxo explícito.** O trabalho anda por colunas visíveis. O limite de WIP existe para proteger o foco, não para burocratizar. O quadro é uma visão, não o produto inteiro.

**Várias visões, os mesmos dados.** Lista priorizada, linha do tempo e calendário leem as mesmas tarefas. Não há cópia nem quadro paralelo.

**Backlog priorizado.** Tarefas têm prioridade simples (baixa a urgente) e uma ordem (`rank`) na lista. O importante aparece primeiro.

**Objetivos e marcos.** Metas no estilo OKR têm resultados-chave mensuráveis. O progresso sai dos valores ou das tarefas e marcos ligados. A saúde do projeto também é calculada, com a regra visível na interface.

**Dependências e bloqueios visíveis.** Uma tarefa pode depender de outra. O bloqueio aparece no cartão, na lista, na linha do tempo e nas métricas. Conflito de agenda (começar antes do bloqueio terminar) também fica visível.

**Métricas de fluxo a partir de dados reais.** Lead time, cycle time, throughput e percentual de progresso saem dos timestamps das tarefas (`created_at`, `started_at`, `completed_at`). Ninguém preenche um relatório de status à mão.

**Um responsável por tarefa.** A posse é única. Isso reduz o “todo mundo e ninguém”.

**Definição de pronto.** O checklist da tarefa torna o “feito” verificável.

**Riscos e retrospectivas.** O risco tem exposição calculada e entra na saúde quando a revisão atrasa ou o impacto é alto. Ciclos curtos são opcionais. A retrospectiva parte dos fatos do período, não só da memória.

**Rastro de auditoria.** Mudanças relevantes ficam no histórico, consultável e somente leitura na API.

**Colaboração em tempo real.** Alterações de tarefas e projetos são transmitidas por WebSocket autenticado, por projeto.

**Interface rápida.** A base já privilegia poucos campos obrigatórios e atalhos simples (Esc fecha o detalhe). Paleta de comandos e atalhos mais ricos vêm depois.

## O que evitamos

**Cascata pesada e portões rígidos.** Planejar tudo no início e travar fases atrasa aprendizado. Datas existem, mas não viram um contrato imutável.

**Relatório manual e métrica de vaidade.** Status escrito à mão envelhece e mente. Contar story points como produtividade também.

**Customização demais.** Poucas categorias, um fluxo padrão bom e colunas ajustáveis com parcimônia. Configuração infinita vira produto para o administrador, não para quem faz o trabalho.

**Spam de notificação.** O MVP atualiza a tela ao vivo. Avisos virão só quando alguém realmente precisar agir.

**Ponto eletrônico disfarçado.** Não há cronômetro de vigilância. Tempo de fluxo é métrica de sistema, não de cobrança individual.

**Campos obrigatórios em excesso.** Para criar projeto ou tarefa, o mínimo basta. O resto pode ser preenchido quando ajudar.

**Ferramenta que só funciona se um gerente alimentá-la.** O quadro e as métricas nascem do próprio trabalho.

## Como isso aparece no modelo

- `Project` tem categoria, status, datas e objetivo opcional.
- `BoardColumn` guarda o fluxo e o limite de WIP.
- `Task` tem um único `owner`, prioridade, dependências, checklist e timestamps de fluxo.
- `Objective` pode ser pessoal ou ligar vários projetos. `KeyResult` guarda valor, unidade, confiança e modo de progresso.
- `Risk` calcula exposição. `Cycle` é opcional e mede concluído versus planejado. `Retrospective` guarda fatos e ações que podem virar tarefas.
- `ProjectMembership` começa só com o dono e já permite papéis depois.
- O histórico (`django-simple-history`) alimenta a linha do tempo do projeto.
