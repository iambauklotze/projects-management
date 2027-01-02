# Sistema visual

A interface é sóbria, escura por padrão e com bastante espaço. O fundo é grafite levemente azulado, o texto é marfim e uma única cor de destaque, o latão, aparece só em estado ativo, foco e progresso.

O nome curto fica em `frontend/src/lib/brand.ts`, na constante `APP_NAME` (`Magnetar`). O nome completo, `Magnetar Projects Management`, fica em `APP_TITLE` e aparece no título da página, no login e nos documentos. A marca na interface é o wordmark `MAGNETAR`, sem símbolo.

## Tipografia

- Interface e títulos: Sora, licença SIL OFL. A família tem terminais próprios e permanece legível em texto corrido, então títulos e corpo compartilham a mesma voz.
- Dados, índices e métricas: IBM Plex Mono, também OFL, com `tabular-nums`.
- Títulos e navegação: caixa alta e tracking moderado. O corpo fica em caixa normal para leitura longa.

Sora foi escolhida porque tem personalidade própria sem imitar uma grotesca industrial. O mono separa o que é medida do que é texto.

## Cores

| Token | Claro | Escuro | Uso |
| --- | --- | --- | --- |
| canvas | `#F7F4EE` | `#0C0E12` | fundo |
| ink | `#1A1C20` | `#F4F1EA` | texto |
| muted | `#5C584F` | `#A8A39A` | texto secundário |
| line | `#DDD6C8` | `#2C3140` | bordas e régua |
| accent | `#7A5428` | `#E7C48A` | ativo, foco, progresso |
| success | `#2F6B4A` | `#9EC9B0` | saudável |
| amber | `#8A5A12` | `#D2BC8A` | atenção |
| rose | `#9A3B34` | `#D7A8A4` | crítico |

O modo claro mantém o papel quente e o mesmo latão, escurecido para contraste. As cores de status ficam dessaturadas e passam em contraste AA nos dois temas.

## Organização das telas

- A barra lateral agrupa projetos, metas e calendário. A paleta `Ctrl/Cmd+K` troca de tela sem mouse.
- O projeto abre com título, estado ao vivo, criação rápida de tarefa e uma faixa de métricas.
- As visões Quadro, Lista, Linha do tempo, Calendário, Saúde, Riscos e Retrospectiva ficam na mesma faixa de abas, sobre os mesmos dados.
- O cartão do quadro, a lista, a busca, a paleta e o histórico usam o identificador `MG-` seguido do número da tarefa.
- O painel da tarefa salva título, descrição, prioridade, datas, bloqueios e checklist ao alterar o campo. O indicador `Salvo` confirma o salvamento.

## Assinatura

- Régua de traços finos sob os cabeçalhos.
- Índice em mono, como `01`, antes do título.
- Progresso em traços verticais, não em barra contínua.
- Login em tela cheia de grafite, com grade discreta desenhada em CSS.

## Componentes

- Botão principal: contorno fino, caixa alta. O preenchimento no hover usa a tinta, não o latão.
- `Button`, `Input`, `Select`, `DatePicker`, `Badge`, `Card`, `PageHeader` e `TickProgress` em `frontend/src/components/ui`.
- O seletor de data aceita digitação rápida (`15`, `15/2`, `hoje`, `seg`, `+3d`) e abre um calendário mensal com a carga de tarefas e marcos do dia. Os atalhos ficam numa coluna à esquerda; em tela estreita, numa linha rolável acima do calendário. O painel vira ou desloca para caber na viewport, e o rodapé mostra a data selecionada por extenso.
- Cantos de 2px. Sem sombra.
- Datas em pt-BR. Duração sem dado útil aparece como `—`.

## Atalhos

- `Ctrl/Cmd+K`: paleta de comandos.
- `C`: foca “Nova tarefa” no projeto. O campo mostra a tecla `C` à direita enquanto está vazio e sem foco.
- `Esc`: fecha o painel da tarefa e a paleta.
