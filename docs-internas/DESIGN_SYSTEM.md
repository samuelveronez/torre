# Torre de Controle — Design System

Atualizado em 24/12/2026. Direção aprovada: aparência discreta inspirada em shadcn/ui, listas compactas no computador e captura simples no celular. O ESCOPO.md define as regras de negócio; este documento define sua apresentação.

## Base e identidade

React/Vite com Tailwind CSS 4 e componentes oficiais shadcn/ui baseados em Radix. Componentes ficam em `src/components/ui`, com personalizações locais. Não adicionar outra biblioteca para a mesma responsabilidade. A grade e o posicionamento da agenda permanecem próprios.

Paleta pensada para o dia todo: cinza levemente azulado, sem branco nem preto puros. Azul #0168BB nas ações principais. Tema claro (padrão): fundo `--page` #F3F4F6, superfície #FCFCFD, texto #242A33, secundário #525C6B, borda #D8DDE4. Tema escuro: fundo #16191F, superfície #1D2128, texto #DFE3EA, secundário #AAB3C0, borda #3A424F, azul #79B8FF. O Painel tem paleta própria no claro e acompanha estas superfícies no escuro. Pessoal e profissional usam indicadores pequenos; a cor vem acompanhada de texto.

Segoe UI, Arial, sans-serif; corpo 14 px, título de tarefa 15 px, metadados 13 px (12 px só em selos e na grade da agenda), seções 16 px e título de página 26 px (22 px no celular). Campos de texto no celular usam 16 px. Espaçamento baseado em 4/8/12/16/24/32 px, controles com cantos de 6 px e painéis com 10 px. Tokens em `src/design-system.css`, compatíveis com tokens antigos durante a migração. Tailwind não injeta Preflight global neste projeto para preservar controles e grade existentes.

## Componentes e relações

- Cabeçalho, campos, estado vazio e aviso de reservas ocultas compartilhados em Experience. Botões, entradas, diálogos, painéis e menus usam componentes shadcn.
- Linhas de tarefas compartilhadas entre Tarefas, Meu dia e seleções: título e conclusão primeiro, metadados claros e labels em faixa secundária; prioridade acessível e ações adicionais em menu. Reservar/Reagendar continua disponível sem arraste.
- Adicionar tarefa cria diretamente. Captura rápida salva na caixa de entrada. Exibir destinos e processamento sem exigir decisões de IA antes do texto.
- Menu lateral em três partes: dia a dia (Meu dia, Caixa de entrada, Tarefas, Agenda semanal), Acompanhar (Painel, Radar, Pessoas e conversas) e rodapé fixo (Modo IA, Baía, Configurações). Labels têm rolagem própria, com barra fina visível só ao passar o mouse ou navegar pelo teclado, e contagens zeradas não aparecem. Grupos em `src/shell/navItems.ts`.
- Captura abre só com o texto, Ditar, Anexar e Guardar. Arquivos podem ser arrastados ou colados em qualquer ponto da janela. Modelo, modo e limites ficam em Detalhes; o aviso sobre o áudio aparece durante o ditado.
- Radar agrupa temas por label em cartões que recolhem, com linhas em vez de um cartão por tema. O cabeçalho do grupo mostra críticos e revisões pendentes; grupos em ordem alfabética, "Sem label" no fim. Classes `rd-*`.
- O detalhe do tema abre em painel lateral com as abas Tema e Tarefas. A partir de 1024 px pode ser ampliado para uma janela central (até 1160 px) com tarefas à esquerda e tema à direita. É o mesmo componente (`rd-detail`, `rd-wide`), então alternar não perde o que foi digitado.
- Nova tarefa mostra título, descrição, área, prazo e labels. Duração, prioridade, situação, pessoa, link e foco ficam em Mais opções.
- Tarefa sem estimativa não mostra tempo; o resumo separa o tempo estimado da quantidade sem estimativa. Regras em `src/duration.ts`.
- Captura: Preservar texto e arquivos quando houver falha. Ditado depende do suporte/permissão do navegador.
- Editor em Sheet lateral, com salvar explícito e confirmação de descarte; corpo rolável e ações no rodapé. Manter todas as restrições de negócio atuais até a etapa funcional.
- Na Home anterior, data e navegação de Meu dia ficam acima das abas. Agenda com filtros avisa quando reservas foram ocultadas e oferece limpar filtros. A contagem considera reservas que atravessam meia-noite.
- Agenda semanal mantém eventos reais e sobreposições. Alternância Dia/Semana e navegação explícita. No celular, iniciar no dia atual da semana exibida ou segunda-feira. Seleção e prévia em painel; no desktop ele permite consultar a agenda, no celular é modal. Nada é aplicado automaticamente.
- Pessoas e conversas preserva vínculo com tarefas e contexto de retorno. No celular, separar lista de pessoas/histórico e conversa. Modo IA usa o nome Histórico do agente.
- Configurações apresenta controles antes de ajuda longa. Estado de integração, carregamento, falha e recuperação deve refletir as respostas existentes; não criar estados fictícios.

## Responsividade

Abaixo de 1024 px, navegação em Sheet, sem alterar a preferência de menu salva. Linhas se reorganizam quando o contêiner tem menos de 720 px, preservando largura do título. Editor ocupa toda a largura abaixo de 768 px. A Home anterior alterna Tarefas e Agenda por abas abaixo de 1024 px. A nova Home se adapta à largura do próprio conteúdo: coluna de contexto ao lado a partir de 860 px, abaixo da lista em telas menores e em coluna única abaixo de 600 px. Rolagem horizontal fica restrita à grade semanal.

Preservar densidades Compacta e Confortável. Não persistir escolhas automáticas de breakpoint como preferência do usuário.

## Acessibilidade e aceite

Rótulos em português, foco visível, nomes acessíveis em ícones, contraste legível e alternativas ao arraste. Dialog/Sheet/Menu Radix gerenciam foco; Escape devolve foco ao acionador. Proteger operações em andamento e alterações não salvas. Alvos de toque de pelo menos 44 px, movimento reduzido e reflow com zoom.

Validar 320, 390, 768, 820, 1024 e 1440 px, ambos os temas/densidades, dados longos, espera, reservas, vazio, erro e teclado. Evidências e limitações ficam na pasta revisao-de-arquitetura. A validação sintética não substitui testes autenticados de integrações nem comprova entrega das funcionalidades pendentes do ESCOPO.md.

Densidade padrão: Confortável, conforme preferência confirmada. A opção Compacta continua disponível; preferências já salvas são preservadas.

Confirmação de descarte do editor usa Dialog, com foco inicial em Continuar editando e retorno à tarefa. O Modo IA preserva acesso ao menu abaixo de 1024 px. Coluna de horários permanece fixa na grade semanal. Captura usa o nome acessível gerado por DialogTitle; campos de credenciais têm rótulo visível.

Interações funcionais: foco do dia sem horário é separado de prazo e reserva. Mudanças de área, duração ou situação em tarefas reservadas usam ReservationDecision; manter em espera cria lembrete tracejado, sem bloquear disponibilidade. FocusReview pede uma decisão sobre focos anteriores. AgendaRange centraliza a faixa horária das grades; horários existentes fora da faixa permanecem acessíveis acima da grade. Propostas do agente abrem a mesma prévia semanal e exigem Aplicar proposta.

Caixa de entrada: cards compactos, texto em 14 px e metadados discretos. Anexos compartilham uma linha com ícone, nome, estado e ação Baixar/Reenviar; o seletor nativo fica oculto. Falhas permanecem visíveis e detalhes técnicos são expansíveis. Evitar dicas explicativas permanentes no fluxo pessoal.

Menus de tarefa compartilham TaskActionMenu: mouse abre o menu e o submenu de prioridade por hover, com pequeno atraso para evitar abertura acidental. A escolha exige clique ou teclado; toque continua disponível. A Home anterior mostra uma única data por extenso, com controles discretos e seletor de data por ícone.

Na Home anterior, foco sem horário, reservas, lembretes e prazos compartilham uma lista sem duplicatas. A linha preserva motivos simultâneos: Target + Foco sem repetir a data selecionada; Clock + Reserva e Bell + Lembrete com horário. Prazo permanece no metadado existente. Atrasadas e acompanhamentos ficam separados, sem repetir itens já presentes na lista do dia.

Cabeçalho da Home anterior alinhado à esquerda acima das ações: dia anterior, data por extenso, próximo dia, calendário e Hoje.

## Nova Home e topo

Classes `dh-*` em `src/ui-kit.css`, sobre os tokens do app (Segoe UI e azul da marca, não a Inter nem o azul do protótipo). Números tabulares e metadados com contraste reforçado.

- Textos diretos, sem frases de efeito: a ferramenta é de uso pessoal. O título da página é a data.
- Ordem de leitura: data; cartão da tarefa em foco; lista em Foco do dia, Atrasadas, Hoje e Aguardando retorno; coluna com Exceções e acompanhamentos, Resumo do dia e Caixa de entrada.
- O cartão principal é compacto. A tarefa dele continua na lista, marcada como Em destaque. Vermelho só para atraso (prazo ou acompanhamento vencido) e prioridade alta.
- Metadados da linha separados por `·`. A área some quando já está filtrada, e só a prioridade alta aparece.
- Atrasadas, Hoje e Aguardando retorno mostram seis itens e a opção Ver todas. No celular, o alvo de foco sai da linha e fica no menu da tarefa.
- Não usar `<header>`, `<footer>` ou `<nav>` sem definir fundo e borda: `src/style.css` ainda aplica fundo branco a esses elementos e quebra o tema escuro.
- Topo em todas as telas: busca (`Ctrl+K`), área, tema e Capturar (`C`). Atalhos inativos sobre diálogo ou menu aberto; `C` inativo durante a digitação. Regras em `src/shell/shortcuts.ts`.

Prévia do planejamento semanal: painel de até 440 px no computador; seleção e título em uma linha ampla, data/hora e justificativa abaixo alinhadas ao título. Título e horário em 14 px; controles de toque de 44 px no celular.
