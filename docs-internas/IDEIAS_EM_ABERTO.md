# Torre de Controle — ideias em aberto

Última revisão em 24/12/2026. Inventário a partir dos chats do Codex e do Claude Code, dos planos e do código disponível na `main`. As decisões do dono de 24/12 estão registradas abaixo. A Baia Ilustrada fica fora deste acompanhamento.

| Ideia | Status | Onde parou | O que falta decidir ou fazer |
| --- | --- | --- | --- |
| CRM pessoal (“Pessoas”) | Protótipo pronto | [Protótipo](https://claude.ai/artifact/8sncmq7G6UrL6yGoCVycAs) de 27/10: ritmo ideal de contato por pessoa, alertas, aniversários, mensagem sugerida em três tons, registro manual de contato e criação de tarefa. Dados fictícios. | Decidir se vale levar ao app, junto ou separado de Pessoas e conversas. Começar por registro manual (tabelas de pessoa e de interação). |

## Um dia / Talvez

- **Página inicial com clima, notícias (RSS) e webrádio.** Há protótipos em várias versões, como minimalista, widescreen, celular, estilo TV e “Atelier 2026”, com conteúdo de exemplo. Se a ideia for retomada, fica por decidir como ela convive com a nova Home “Meu dia”. [Protótipos](https://claude.ai/artifact/MNfUuer88jnZT1V9d1e6BY)
- **IA editar notas ou temperatura do Radar.** O Modo IA já consulta os temas. A ideia é permitir que ele proponha mudanças nas anotações ou na temperatura (**Observar**, **Atenção** ou **Crítico**). Se for retomada, fica por definir como revisar e aplicar as propostas. [PRD do Radar](https://github.com/samuelveronez/torre/blob/0a4a8be/docs-internas/PRD_RADAR_ATENCAO.md) · [Consulta ao Radar pelo Modo IA](https://github.com/samuelveronez/torre/commit/31b0844)

## Ideias rejeitadas

Decisões do dono registradas em 24/12/2026.

| Ideia | Status | Escopo da decisão |
| --- | --- | --- |
| App móvel no Bubble | Rejeitada | Continuar a experiência de Tarefas no Bubble com o Supabase. |
| WhatsApp como canal da Torre | Rejeitada | Integrar WhatsApp para receber, enviar ou capturar demandas na Torre. |
| Capturar tarefas pelo Telegram | Rejeitada | Criar tarefas a partir de mensagens ou áudios enviados ao bot. O resumo diário é um recurso já disponível. |
| Organizar a agenda pelo Modo IA | Rejeitada | Ampliar o agente para organizar a agenda. A proposta de reserva de tarefas com prévia é um recurso já disponível. |
| Mensagens executivas prontas | Rejeitada | Ideia do Master Context de transformar temas em mensagens executivas estruturadas. |
| Mapa de relacionamento com stakeholders | Rejeitada | Ideia do Master Context de mapear influência e alinhamento e sugerir ações por pessoa. |
| Simulador de conversas difíceis | Rejeitada | Ideia do Master Context de treinar respostas e receber avaliação e sugestões. |
| Labels pai e filha | Rejeitada | Criar uma hierarquia como “Squad A → Grandes Entregas” e fazer o filtro da label pai incluir as filhas. |
| Vincular atas de 1:1 à agenda | Rejeitada | Vincular a ata ao compromisso específico no calendário. As atas por pessoa e os combinados já existem em Pessoas e conversas. |
| Revisar sugestões da Caixa de entrada antes de criar tarefas | Rejeitada | Selecionar e aceitar as sugestões antes da criação. O fluxo atual cria as tarefas na triagem e oferece desfazer. |

## Itens arquivados

| Item | Status | Registro |
| --- | --- | --- |
| Nova Home “Meu dia” | Implementada em 24/12/2026 | Protótipo levado ao app com dados reais. A Home anterior continua disponível por um tempo, a pedido do dono. [Registro de progresso](PROGRESSO.md) |
| Vincular a pessoa na criação da tarefa por combinado | Publicado e validado em produção | Desde 24/12/2026, **Salvar e criar tarefas** vincula a nova tarefa em **Aguardando retorno** à pessoa cadastrada na conta. Nomes sem cadastro ficam como texto. [Registro de progresso](PROGRESSO.md#vínculo-de-pessoas-nos-combinados) · [Commit de implementação](https://github.com/samuelveronez/torre/commit/658c919066b26ffddfa5bf92fff9236da184b99e) |
| Divulgar avanços dos temas | Implementada em 24/12/2026, publicada em 28/12/2026 | O Radar ganhou **Exportar**: Markdown dos temas para copiar ou baixar. O formato final fica com o agente de IA do dono. Temas já encerrados não entram. [Registro de progresso](PROGRESSO.md) |
| Subtarefas | Implementada em 28/12/2026, publicação pendente | Rejeitada em 24/12/2026 e retomada a pedido do dono. Etapas simples, com ordem e progresso, em tarefas e temas do Radar; sem prazo, duração ou prioridade próprios. [Registro de progresso](PROGRESSO.md) |
| Área “Decidir” | Arquivada | Conceito da nova Home para destacar o que está esperando uma decisão do dono, ao lado de Executar e Monitorar. O protótipo avançou com **Exceções e acompanhamentos**, que mostra atrasos e retornos. [Registro da nova Home](PROGRESSO.md) |
| Painel Consolidado de 20/10 | Implementado e arquivado | Publicado em 20/10/2026 para desktop e tablet. A tela **Painel** reúne Prazos, Bloqueios, Temas e uma simulação de vencimentos. Em Bloqueios, **Cobrar** abre o Modo IA com um pedido preparado a partir das pendências da pessoa. [Publicação do Painel](https://github.com/samuelveronez/torre/commit/52e0edf) · [Fluxo de cobrança](https://github.com/samuelveronez/torre/commit/b6756ad) |
| Radar: histórico das anotações | Arquivada | Ideia de guardar versões anteriores das notas dos temas. |
| Radar: revisões pendentes no resumo do Telegram | Arquivada | Ideia de acrescentar ao resumo diário os temas que precisam de revisão. |
| Radar: alertas automáticos de revisão | Arquivada | Ideia de emitir avisos automáticos quando uma revisão estiver pendente. |

## Referências para retomar

- **Home e Decidir.** Chat “Criar protótipo premium da Home” e seção “Nova Home” do [registro de progresso local](PROGRESSO.md).
- **Subtarefas e labels.** Chats “Planejar inclusão de subtarefas” e “Gerir temas e ajustar o app”.
- **1:1 e divulgação.** Chat “Avaliar funcionalidades para One One”, [escopo de Conversas](https://github.com/samuelveronez/torre/blob/0a4a8be/docs/CONVERSAS.md) e [PRD do Radar](https://github.com/samuelveronez/torre/blob/0a4a8be/docs-internas/PRD_RADAR_ATENCAO.md).
- **WhatsApp e Telegram.** Chat “Avaliar conexão do WhatsApp à Torre” e [documentação do Telegram](https://github.com/samuelveronez/torre/blob/0a4a8be/docs-internas/TELEGRAM.md).
- **Agenda no Modo IA.** [Plano do Modo IA](https://github.com/samuelveronez/torre/blob/0a4a8be/docs-internas/PLANO_MODO_IA.md) e [escopo da Torre](https://github.com/samuelveronez/torre/blob/0a4a8be/docs-internas/ESCOPO.md).

## Experimentos separados

- **Mundo 3D.** Prévia independente com dados de demonstração. Segue como experimento, sem integração com o app principal. [Código da prévia](https://github.com/samuelveronez/torre/tree/0a4a8be/docs/mundo-3d)
- **Arte Generativa e Sistema Operacional Pessoal.** Demonstrações arquivadas a pedido do dono. Cópia local preservada em `torre-arquivo/conceitos-650d0fa/index.html`. [Commit de arquivamento](https://github.com/samuelveronez/torre/commit/c32daf1)

## Revisão do outro agente

Feita em 24/12/2026 pelo Claude Code: a linha do WhatsApp foi atualizada e as ideias abaixo dela, a partir de “CRM pessoal”, foram acrescentadas.

- **Origem.** Chats “Protótipo CRM pessoal”, “Página inicial com clima, notícias e rádio”, “WhatsApp na torre sem web”, “Arquitetura Bubble/Supabase mobile”, “Análise de objetivo”, “Painel consolidado na Torre” e “Consolidar cadastro de nomes duplicados”; [PRD do Radar](https://github.com/samuelveronez/torre/blob/0a4a8be/docs-internas/PRD_RADAR_ATENCAO.md) e [registro de progresso](PROGRESSO.md).
- **Limite.** Os chats longos foram lidos por trechos e as sessões na nuvem não aparecem na lista local.

Ao revisar outros chats, registre a origem e a última decisão conhecida. Se houver apenas uma menção, marque **A confirmar** até encontrar uma decisão ou evidência de entrega.
