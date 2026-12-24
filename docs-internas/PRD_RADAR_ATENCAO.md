# PRD — Radar de Atenção

**Produto:** Torre de Controle Executiva  
**Versão:** 1.5 — MVP simplificado (revisado após avaliação)  
**Data:** 30/10/2026  
**Status:** v1.4 (Novo tema) implementada e publicada em 30/10/2026; v1.5 (vincular tarefa existente) implementada no código, migration e publicação pendentes do dono — ver `PROGRESSO.md`  
**Repositório:** `samuelveronez/torre`  
**Banco:** Supabase — projeto Torre de Controle (`nvxwqrpztecrvrxoddxf`)

## 1. Resumo executivo

Transformar a tag **Radar** em uma experiência de acompanhamento de temas estratégicos, preservando o princípio: **Radar monitora; tarefa executa; Aguardando acompanha dependências**.

Itens do Radar não são, por padrão, entregas com vencimento. Devem ficar visíveis para revisão periódica, receber um nível de atenção, permitir anotações livres e gerar tarefas executáveis vinculadas quando necessário — sem serem automaticamente incluídos na programação semanal.

O MVP deve seguir KISS/DRY: reutilizar a estrutura atual, criar **apenas uma tabela auxiliar** para dados de Radar e **não criar tabela de histórico/updates**. O usuário escreverá e atualizará o contexto em **uma caixa de texto única**.

## 2. Problema e objetivo

Atualmente temas com a tag Radar coexistem em `torre_tasks` com tarefas executáveis. Isso causa:
- Datas atribuídas indevidamente durante redistribuição semanal;
- Temas tratados como atrasados ou concluíveis;
- Mistura de monitoramento estratégico com carga de execução;
- Falta de revisão periódica e clareza sobre quais temas pedem atenção.

**Objetivo:** uma página leve de Radar com temperatura, revisão, anotações atuais e vínculo com ações, sem desfigurar o fluxo atual de tarefas.

**Não objetivos no MVP:** IA editando notas ou temperatura, resumo do Telegram com revisões pendentes, IA preditiva, alertas automáticos externos, linha do tempo, versões de notas, tabela de updates, dashboard avançado, novo sistema de projetos.

## 3. Estado atual verificado em 29/10/2026

Estruturas existentes:
- `torre_tasks`: `id`, `user_id`, `title`, `description`, `status` (`todo`/`waiting`/`completed`), `priority` (`none`/`low`/`medium`/`high`), `due_date`, `follow_up_date`, `focus_date`, `updated_at`, `archived_at`, `source`, campos de sincronização com Google Tasks;
- `torre_labels`: etiquetas, incluindo **Radar**;
- `torre_task_labels`: vínculo muitos-para-muitos entre tarefas e etiquetas;
- `torre_task_people`: pessoas associadas às tarefas;
- `torre_triage_history`: histórico de triagem de capturas, **não** apropriado para anotações de Radar.

No momento da consulta: **11 itens ativos** com tag Radar; 9 em `todo` e 2 em `waiting`. Números são fotografia pontual, não requisito permanente.

## 4. Usuário e fluxos

**Usuário-alvo:** responsável pela Torre que acompanha programas, dependências, ideias e assuntos estratégicos, sem necessariamente ter uma próxima ação executável.

**Fluxo A — Consultar:** abrir Radar → visualizar assuntos e temperatura → filtrar → abrir detalhes.

**Fluxo B — Revisar:** abrir tema → ler descrição e notas → editar notas e/ou temperatura → salvar → marcar revisão como realizada → próxima revisão recalculada.

**Fluxo C — Converter atenção em execução:** abrir tema → criar tarefa relacionada com título, prioridade e vencimento → tarefa aparece no fluxo habitual de execução; tema permanece no Radar.

**Fluxo D — Organizar semana:** considerar apenas tarefas executáveis. Tema com Radar não recebe vencimento ou bloco de execução automático. Uma tarefa vinculada ao Radar **não herda** automaticamente a tag Radar.

**Fluxo E — Criar tema (caminho principal):** página Radar → “Novo tema” → preencher o formulário → salvar. Um único salvamento cria a tarefa-tema em `torre_tasks`, vincula a etiqueta Radar e grava `torre_radar`, sem `due_date`. O tema aparece de imediato na lista.

**Fluxo F — Vincular tarefa existente:** abrir tema → em “Ações vinculadas”, escolher “Vincular tarefa existente” → buscar e selecionar uma tarefa já criada → confirmar. A tarefa passa a aparecer nas ações do tema sem mudar prazo, prioridade, status, labels nem área. Para corrigir um engano, “Desvincular” na própria linha da ação.

**Campos do formulário “Novo tema”** (os mesmos do detalhe, para criar e editar com a mesma tela):
- Título (obrigatório);
- Descrição (`torre_tasks.description`);
- Temperatura: Observar / Atenção / Crítico (padrão Observar);
- Periodicidade de revisão: 7 / 15 / 30 dias (padrão 15);
- Próxima revisão (`next_review_date`): padrão hoje + periodicidade, editável;
- Anotações e contexto atual (`notes`);
- Pessoas relacionadas (estrutura `torre_task_people`);
- Área (campo existente da tarefa).

Fora do formulário, por regra: prazo (`due_date`), prioridade e duração, que pertencem às tarefas vinculadas. Aguardando (`waiting_for`, `follow_up_date`) segue só no fluxo atual de tarefas, para o tema legado (RN07).

## 5. Requisitos funcionais

| ID | Requisito | Prioridade |
|---|---|---|
| RF01 | Página exclusiva listando itens ativos com tag Radar | P0 |
| RF02 | Temperatura do tema: `observar`, `atencao`, `critico` | P0 |
| RF03 | Revisão periódica a cada 7, 15 ou 30 dias; exibição de próxima revisão | P0 |
| RF04 | Campo de texto livre e único (`notes`) para contexto/atualizações, editável e persistente | P0 |
| RF05 | Criação de tarefa executável vinculada ao tema Radar | P0 |
| RF06 | Filtros por temperatura e revisão pendente | P1 |
| RF07 | Exibição opcional de pessoas ligadas ao tema pela estrutura existente | P1 |
| RF08 | Exibição de tarefas vinculadas e seus status | P0 |
| RF09 | Ação “Encerrar tema”: arquiva o tema, preservando notas e configuração | P1 |
| RF10 | Renomear o gráfico de prazos atual (`RadarView`, view `prazos`) para “Prazos”, liberando o nome Radar | P0 |
| RF12 | **“Vincular tarefa existente”** no detalhe do tema: busca entre as tarefas abertas já criadas (que não são temas) e grava o vínculo (`radar_task_id`) sem alterar nenhum outro campo da tarefa (Fluxo F) | P0 |
| RF13 | **“Desvincular”** numa ação vinculada: remove só o vínculo; a tarefa permanece intacta | P1 |
| RF11 | Botão **“Novo tema”** na página Radar: formulário com todos os campos do Radar (ver Fluxo E); é o caminho principal de criação | P0 |

**Removidos em v1.1:** histórico automático de atualizações, tabela `torre_radar_updates`, timeline, controle de versões das notas.

## 6. Proposta de interface

**Protótipo de referência:** [`PRD_RADAR_ATENCAO_prototipo.html`](PRD_RADAR_ATENCAO_prototipo.html) (abrir no navegador). Mostra a página Radar, a edição do tema e o “Novo tema”, com dados de exemplo. É referência de **estrutura, campos e comportamento**, não de estilo.

> **Design system obrigatório.** O protótipo usa CSS próprio apenas para ser autônomo. Ao desenvolver, **respeitar o design system da Torre**: usar o kit `src/ui-kit.css` (escopo `.tc`: `.btn`, `.inp`, `.badge`, `.tbl`, `.seg`, `.tc-modal`, `.tc-panel` etc., tokens `--tc-*` e modo escuro), utilitários Tailwind ou tokens de `src/design-system.css`, conforme `docs-internas/DESIGN_SYSTEM.md` e o `AGENTS.md`. Não copiar o CSS do protótipo nem criar CSS global novo. Conferir a tela lado a lado com os mockups (claro, escuro e 390 px).

### Página Radar
- Contadores: monitorados, em atenção/críticos, com revisão pendente;
- Busca por título/texto e filtros por temperatura e revisão;
- Temas agrupados por label ou em lista única (24/12/2026, ver [`PLANO_RADAR_LABELS.md`](PLANO_RADAR_LABELS.md));
- Cards com título, temperatura, pessoa(s) quando houver, resumo e próxima revisão;
- Clique abre edição/detalhe em tela dedicada ou painel integrado ao padrão visual atual da Torre;
- **Não** exibir “atrasado” por falta de revisão; exibir **“Revisão pendente”**.

### Detalhe do tema
- Título e descrição original;
- Temperatura: Observar / Atenção / Crítico;
- Periodicidade: 7 / 15 / 30 dias;
- Próxima revisão e botão “Revisado”;
- Campo **Anotações e contexto atual**: textarea multilinha editável;
- Ação “Salvar” com estado de sucesso/erro; pode evoluir para autosave com debounce e controle de concorrência;
- Botão “Criar tarefa vinculada” e listagem simples das ações.

**Sem histórico automático:** salvar substitui o texto anterior. Usuário pode escrever datas manualmente no conteúdo caso queira registro cronológico.

## 7. Regras de negócio

**RN01 — Sem vencimento automático.** Tema com tag Radar não ganha `due_date` na programação semanal; `due_date` fica nulo por padrão.

**RN02 — Revisão ≠ vencimento.** `next_review_date` só indica necessidade de olhar novamente; nunca participa de métricas de tarefas atrasadas ou de carga executável.

**RN03 — Temperatura ≠ prioridade.** Temperatura mede atenção ao tema; prioridade das tarefas executáveis continua independente.

**RN04 — Tarefa vinculada, Radar preservado.** Criar tarefa nova não converte, conclui ou remove o tema; a ação tem sua própria prioridade, status e prazo.

**RN05 — Nota única.** `notes` representa o contexto atual; editar e salvar substitui a versão anterior; sem versões nem registros de atualização separados.

**RN06 — Revisão.** Confirmar revisão grava `last_reviewed_at` e calcula `next_review_date` conforme intervalo escolhido. Editar notas isoladamente **não** implica confirmar revisão.

**RN07 — Respeitar status Aguardando.** Tema com tag Radar pode ter status `waiting` na estrutura antiga. Preservar `waiting_for` e `follow_up_date` existentes. Datas de acompanhamento não devem ser confundidas com datas de execução nem revisão do Radar.

**RN08 — Preservação de dados.** Migração não deve excluir, concluir ou renomear registros e etiquetas existentes. Fazer backfill idempotente.

**RN09 — Google Tasks (somente importação, conforme `ESCOPO.md`).** A importação ignora itens que seriam temas Radar: não os cria nem os atualiza. Temas já existentes não são alterados nem apagados por reimportação, e nada é excluído no Google.

**RN15 — Vínculo de tarefa existente.** Só se vincula tarefa ativa (não arquivada), não concluída e que não seja tema Radar (tem a etiqueta Radar) nem o próprio tema; o tema precisa ser um tema ativo do mesmo usuário. Vincular e desvincular alteram **apenas** `radar_task_id`: `due_date`, prioridade, status, labels, pessoas, área e reservas ficam como estão, e a tarefa não herda a etiqueta Radar (RN04). Cada tarefa tem no máximo um tema: vincular a outro tema move o vínculo, e a interface avisa quando a tarefa escolhida já pertence a outro tema. A operação é uma RPC atômica (`torre_link_task_to_radar`), porque `torre_save_task` só grava `radar_task_id` na criação.

**RN11 — Predicado único de tema Radar.** “É tema Radar” = tarefa ativa com a etiqueta Radar. Existe uma única definição (função/view no banco e um helper único no frontend), usada por: distribuição semanal, atrasadas, Meu dia, foco, sugestões de agenda, Modo IA e resumo do Telegram, que passam a excluir temas Radar. Tarefas vinculadas (`radar_task_id`) continuam executáveis. O predicado usa a etiqueta, não a existência de linha em `torre_radar`.

**RN12 — Criação do registro.** Pelo “Novo tema” (RF11) o registro nasce junto com a tarefa-tema, de forma atômica (uma RPC ou transação; não pode ficar tarefa etiquetada sem registro nem o contrário). Como rede de segurança para temas etiquetados por outros caminhos, a página Radar cria, ao abrir, o registro `torre_radar` (padrões: `observar`, 15 dias, notas vazias) de cada tema que ainda não tem, de forma idempotente. Até o registro existir, o tema já é excluído das métricas de execução (RN11).

**RN13 — Notas: último a salvar vence.** Sem controle de concorrência no MVP; risco de sobrescrita entre dispositivos aceito pelo dono.

**RN14 — Encerrar tema.** Arquiva a tarefa-tema (`archived_at`), preserva `torre_radar` e as ações vinculadas, e remove o tema da lista. Tema Radar não é “concluído”.

**RN10 — Isolamento.** Todas as operações respeitam usuário proprietário e RLS.

## 8. Modelo de dados proposto

### Reutilizar
- `torre_tasks` para título, descrição, pessoas, status e vínculo com labels;
- `torre_labels` + `torre_task_labels` para identificar Radar.

### Criar somente `public.torre_radar`
| Campo | Tipo sugerido | Regra |
|---|---|---|
| `task_id` | uuid, PK | FK para `torre_tasks.id`, relação 1:1 |
| `user_id` | uuid, not null | Mesmo proprietário da tarefa |
| `temperature` | text, not null | check in (`observar`, `atencao`, `critico`); default `observar` |
| `review_interval_days` | integer, not null | check in (7,15,30); default 15 |
| `next_review_date` | date, nullable | Quando revisar novamente |
| `last_reviewed_at` | timestamptz, nullable | Última revisão confirmada |
| `notes` | text, not null | default texto vazio |
| `updated_at` | timestamptz, not null | Última alteração da configuração/notas |

**Integridade e segurança:** estabelecer FK composta `(user_id,task_id)` para `torre_tasks(user_id,id)` se houver chave/unique correspondente; habilitar RLS e políticas por `auth.uid() = user_id`; índice `(user_id,next_review_date)`.

### Vínculo das ações
Adicionar `radar_task_id uuid null` em `torre_tasks`, com FK para o registro pai; assegurar mesmo `user_id` e impedir autorreferência. Se necessário, usar FK composta e índice `(user_id,radar_task_id)`. Não atribuir automaticamente a label Radar às ações-filhas.

**Nota:** estes são requisitos de esquema, não migração executada. Validar constraints e padrões de RLS do projeto antes de implementar.

## 9. Migração e compatibilidade

1. Criar tabela e coluna de vínculo, constraints, índices e RLS;
2. Identificar itens pela etiqueta Radar, respeitando usuário e itens não arquivados;
3. Criar `torre_radar` idempotentemente, com temperatura `observar`, revisão padrão de 15 dias, `next_review_date` = data do backfill + 15 dias e notas vazias; preservar a descrição preexistente em `torre_tasks.description`. Registros de temas novos nascem pela RN12;
4. **Não alterar `due_date` no backfill.** Temas com prazo preexistente continuam visíveis como tarefas até o dono revisar manualmente; nenhum prazo é apagado ou movido;
5. Aplicar o predicado único (RN11) em organização semanal, vencidos, Meu dia, foco, sugestões, Modo IA, Telegram, métricas de conclusão e importação do Google Tasks (RN09), sem excluir tarefas-filhas executáveis;
6. Manter status/aguardando existentes, `follow_up_date` e as etiquetas;
7. Verificar contagens antes/depois e executar testes de regressão.

Se um item perder a tag Radar, definir comportamento explícito de configuração órfã (preferir preservar metadados e ocultar da página, sem exclusão automática).

## 10. Critérios de aceite (BDD)

**CA01 — Identificar tema**  
Dado um item ativo com a tag Radar, quando abrir a página Radar, então o item aparece sem ser tratado como tarefa vencida.

**CA02 — Nota persistente**  
Dado um tema Radar, quando editar e salvar anotações, então reabrir o tema mostra o texto salvo, sem criar registro histórico.

**CA03 — Preservação de nota**  
Dado um tema com notas, quando mudar temperatura ou periodicidade, então o texto permanece íntegro.

**CA04 — Revisão**  
Dado um tema com periodicidade de 15 dias, quando confirmar revisão, então `last_reviewed_at` é atualizado e a próxima revisão é agendada para 15 dias depois; nenhuma tarefa é criada.

**CA05 — Revisão pendente**  
Dado `next_review_date` no passado, quando consultar Radar, então o estado é “Revisão pendente”, e não “Tarefa atrasada”.

**CA06 — Criar ação**  
Dado um tema Radar, quando criar uma tarefa vinculada, então ela aparece em A fazer, com vencimento/prioridade próprios; o tema permanece no Radar e a tarefa não herda a tag Radar automaticamente.

**CA07 — Distribuição semanal**  
Dado um tema Radar sem data, quando executar a distribuição semanal, então nenhum vencimento é atribuído ao tema, mesmo se `status='todo'`.

**CA08 — Dependências**  
Dado um item Radar em Aguardando, quando migrar ou revisar, então `waiting_for` e `follow_up_date` não são apagados.

**CA09 — Acesso**  
Dado um usuário autenticado, quando consultar ou alterar Radar, então só consegue ler e editar registros próprios, observadas as políticas RLS.

**CA10 — Integridade**  
Dada uma ação vinculada, quando consultar o tema, então o relacionamento pertence ao mesmo usuário e não aponta para si próprio.

**CA11 — Novo tema**
Dado a página Radar, quando preencher o formulário “Novo tema” com título e demais campos e salvar, então existem a tarefa-tema com a etiqueta Radar e o registro `torre_radar` com os valores informados, sem `due_date`; o tema aparece na lista e não aparece em atrasadas, semana nem Meu dia. Se qualquer parte falhar, nada é criado.

**CA12 — Formulário completo**
Dado o formulário “Novo tema” ou o detalhe de um tema, então ambos expõem os mesmos campos (título, descrição, temperatura, periodicidade, próxima revisão, anotações, pessoas e área), e editar pelo detalhe não exige outra tela.

**CA13 — Vincular existente**
Dada uma tarefa aberta que não é tema, quando eu a vincular a um tema pelo detalhe, então ela aparece em “Ações vinculadas” desse tema, e `due_date`, prioridade, status, labels e área continuam iguais; a tarefa não vira tema e segue executável.

**CA14 — Regras do vínculo**
Dado o seletor de “Vincular tarefa existente”, então ele não oferece temas Radar, tarefas concluídas nem tarefas já vinculadas a esse tema; e o banco recusa vínculo com tema de outro usuário, consigo mesmo ou com tarefa-tema. “Desvincular” remove o vínculo e preserva a tarefa.

## 11. Entregas e etapas sugeridas

1. **Schema e segurança:** tabela `torre_radar`, coluna `radar_task_id`, FK, RLS e índices;
2. **Consulta e UI:** página Radar, botão “Novo tema” com formulário completo (RF11), temperatura, filtros e detalhe;
3. **Edição:** campo único de notas e salvamento com feedback;
4. **Revisão:** periodicidade, botão de revisão e estado pendente;
5. **Ações:** criar tarefa vinculada, vincular tarefa existente (RF12) e desvincular (RF13), e listar ações;
6. **Compatibilidade:** programação semanal, vencidos, métricas, integração Google Tasks;
7. **Backfill e testes:** preservar 11 registros Radar observados na consulta inicial e validar comportamento da Torre.

## 12. Indicadores de sucesso

- Percentual de temas revisados dentro da periodicidade configurada;
- Número de temas Radar que geraram tarefas executáveis;
- Meta **zero** de temas Radar com vencimento atribuído automaticamente;
- Meta **zero** de temas Radar contabilizados indevidamente como tarefas atrasadas.

## 13. Decisões de produto e pendências técnicas

**Decidido:** notas em campo único, sem histórico; Radar sem prazo por padrão; revisão separada de vencimento; tema pode gerar várias ações; reuso da tag atual e da tabela `torre_tasks`.

**Decidido em 30/10/2026:** importação não traz temas Radar (RN09); predicado único (RN11); criação do registro pelo frontend (RN12); backfill não toca `due_date`; último a salvar vence (RN13); nome Radar fica com a nova página e o gráfico vira “Prazos”; “Encerrar tema” = arquivar (RN14); IA, captura e Telegram fora do MVP além da exclusão das métricas.

**Validar na implementação:** UX de salvamento, tratamento de prazo de entrega explicitamente informado em tema Radar, política ao retirar e recolocar a tag Radar (preferir restaurar a configuração preservada), fórmula da próxima revisão (a partir da data da confirmação), data de revisão em America/Sao_Paulo, e estados vazio/carregando/erro, 390 px e modo escuro conforme o kit `ui-kit.css`.

**Testes obrigatórios:** teste SQL de isolamento entre usuários para `torre_radar` e `radar_task_id`; teste da regra de revisão; teste de regressão do predicado único nos seletores do frontend. **Rollback:** migration aditiva; reverter = ocultar a página (nada é removido). Publicar a migration antes de qualquer Edge Function que dependa dela.

---

**Registro:** documento de requisitos somente. Nenhuma mudança de schema, dados, código de produção ou implantação do Supabase foi solicitada ou executada ao salvar este PRD.
