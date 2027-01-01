# Sistema visual do Nexo

O Nexo usa um sistema sóbrio: fundo neutro levemente frio, bordas finas e pouco sombra. A cor principal é um azul-tinta, não o índigo padrão de templates.

## Tipografia

- Interface: IBM Plex Sans.
- Números, identificadores e métricas: IBM Plex Mono, com `tabular-nums`.
- Títulos: peso 600 e `letter-spacing: -0.02em`.
- Corpo: 13px. Títulos de página: 24px.

## Cores

| Token | Claro | Escuro | Uso |
| --- | --- | --- | --- |
| canvas | `#F3F4F3` | `#101413` | fundo do app |
| paper | `#FBFCFB` | `#171C1A` | barras e colunas |
| raised | `#FFFFFF` | `#1C2220` | painéis |
| ink | `#1C2220` | `#E8ECEA` | texto |
| muted | `#5E6864` | `#9AA39F` | texto secundário |
| line | `#E1E5E3` | `#2A322F` | bordas |
| accent | `#1F4E68` | `#7BA8C4` | ação principal |
| success | `#1F7A4D` | `#6FCB9A` | saudável |
| amber | `#A15C07` | `#E0B15A` | atenção |
| rose | `#B42318` | `#F0A09A` | crítico |

As combinações de texto e fundo foram escolhidas para contraste AA nos dois temas.

## Componentes

- `Button`, `Input`, `Select`, `DateField`, `Badge`, `Card` em `frontend/src/components/ui`.
- Datas aparecem em pt-BR (`09 jan` ou `09/01/2027`). Prazos próximos usam `hoje`, `amanhã` ou `atrasada 2 dias`.
- Duração sem dado útil aparece como `—`, com dica no hover. Acima de 24 h, o texto usa dias, por exemplo `2,5 dias`.
- `EmptyState`, `Skeleton` e `Toast` cobrem vazio, carregamento e confirmação com desfazer.
- Ícones: Lucide. Sem emoji como ícone.
- Raio: 6px em controles, 8px em painéis.
- Espaçamento em grade de 4/8px.
- Transições de 150–200ms.

## Atalhos

- `Ctrl/Cmd+K`: paleta de comandos.
- `C`: foca “Nova tarefa” no projeto.
- `Esc`: fecha o painel da tarefa e a paleta.
