# Plano — Radar agrupado por label

**Data:** 24/12/2026 · **Status:** etapas 1 e 2 publicadas em 24/12/2026; etapa 3 (classificar os temas) com o dono (ver `PROGRESSO.md`) · Complementa o [PRD do Radar](PRD_RADAR_ATENCAO.md)
**Protótipo:** [`PLANO_RADAR_LABELS_prototipo.html`](PLANO_RADAR_LABELS_prototipo.html) (dados fictícios; abrir no navegador)

## Objetivo

Ver os temas do Radar reunidos por assunto (cada label é um grupo) e saber, sem abrir nada, qual assunto tem temas críticos ou revisões pendentes.

## Solução

Usar as **labels que a Torre já tem**. Um tema é uma tarefa com a label Radar e pode ter outras labels; cada uma delas vira um grupo. Não há tabela, coluna nem cadastro novo. O que falta hoje é mostrar e editar essas labels na página Radar.

Não cria hierarquia de labels ("pai e filha" foi rejeitada em 24/12/2026).

## Como a tela funciona

1. **Por label / Lista única.** "Por label" é o padrão; "Lista única" mantém a ordem atual por urgência. A escolha fica salva por usuário.
2. **Cabeçalho do grupo:** cor, nome, quantidade, críticos e revisões pendentes. Clicar recolhe ou expande; o estado fica salvo. Há "Recolher todos / Expandir todos".
3. **Ordem:** grupos em ordem alfabética, para ficarem sempre no mesmo lugar, com "Sem label" no fim. Dentro do grupo vale a ordem atual: críticos, revisão pendente, revisão mais próxima.
4. **Linhas no lugar de cartões:** cada grupo é um cartão com linhas, para caber mais temas na tela.
5. **Classificar sem abrir o tema:** cada linha tem "Labels" (ou "Definir label"), com opção de desfazer.
6. **Novo tema e detalhe** ganham o campo Labels. O "+" do grupo abre "Novo tema" com a label marcada.

## Regras

| ID | Regra |
| --- | --- |
| RL01 | A label Radar nunca vira grupo nem aparece como opção. Ela é sempre preservada ao salvar; retirá-la tiraria o tema do Radar. |
| RL02 | Tema com duas labels aparece nos dois grupos, com "Também em …". Os três contadores do topo contam cada tema uma vez. |
| RL03 | Só labels ativas formam grupo. Tema que só tem label arquivada vai para "Sem label", e o vínculo com a arquivada é preservado. |
| RL04 | Busca e filtros valem dentro dos grupos. Grupo sem resultado some; com filtro ativo, os grupos aparecem abertos sem alterar o que estava recolhido. |
| RL05 | Mudar a label não altera revisão, temperatura, notas nem ações vinculadas, e as ações não herdam labels do tema (RN04 do PRD). |
| RL06 | As opções são as labels da área do tema ou de "ambas" (`labelMatchesArea`), além das que o tema já tem. |

## Etapas

### 1. Agrupar e classificar (só frontend, sem banco)

- `src/radar/radarModel.ts`: `groupThemes(themes, labels, radarId)` e a função que troca labels preservando Radar e arquivadas (ficaram em `src/radar/themeGroups.ts`). `ThemeDraft` ganha `labelIds`; `draftChanged` compara hoje com `!==` e precisa comparar listas.
- `src/radar/Radar.tsx`: alternância, grupos e preferências (`usePreference`). Extrair `RadarGroup.tsx`, `ThemeRow.tsx` e `ThemeLabelMenu.tsx`, este com o dropdown que o app já usa.
- `src/radar/ThemeForm.tsx` e `RadarDetail.tsx`: campo Labels com `LabelChips`.
- `src/main.tsx`: `saveTheme` passa a aceitar `labelIds`. A gravação já existe (`setTasks` chama `torre_set_task_labels`).
- **Contador do menu lateral:** hoje a contagem por label inclui os temas do Radar (`shellCounts.labels`), que não aparecem em Meu dia. Classificar os temas inflaria esses números; passar a contar só `executableTasks`, exceto na própria label Radar.
- Estilos no `src/ui-kit.css`, dentro de `.tc`. Não copiar o CSS do protótipo.

### 2. Label já em "Novo tema" (migration pequena)

`torre_create_radar_theme` grava apenas a label Radar. Nova migration com `create or replace`, mesma assinatura, lendo `p_fields->'label_ids'` e recusando label de outro usuário ou arquivada. Assim o tema continua nascendo inteiro ou não nascendo (CA11 do PRD).

**Publicação:** o dono aplica a migration e só depois o site é publicado. Na ordem inversa, o tema seria criado sem as labels e sem aviso. Se preferir não mexer no banco agora, a etapa 1 funciona sozinha: cria-se o tema e define-se a label na linha.

### 3. Classificar os temas atuais (dono)

Os temas ainda sem label aparecem juntos em "Sem label". Basta criar as labels que faltarem em Configurações › Labels e usar "Definir label" em cada linha. Nada é classificado automaticamente.

## Critérios de aceite

- **CL01** Tema com Radar e outra label aparece no grupo dessa label; só com Radar, em "Sem label".
- **CL02** Tema com duas labels aparece nos dois grupos e conta uma vez em "Monitorados".
- **CL03** Definir ou retirar label muda o grupo na hora, continua depois de recarregar, pode ser desfeito e mantém a label Radar.
- **CL04** Recolher um grupo e recarregar mantém o grupo recolhido; buscar um tema dentro dele o mostra.
- **CL05** Falha ao salvar mantém o tema no grupo anterior e mostra erro.
- **CL06** "Lista única" mostra os mesmos temas, na ordem atual.
- **CL07** Em 390 px não há rolagem horizontal; tudo funciona por teclado, no claro e no escuro.

## Testes

- `radar_model_test.ts`: grupos, ordem, duas labels, arquivada, preservação da label Radar.
- `radar_ui.mjs`: agrupar, recolher, definir label, desfazer, criar pelo "+" do grupo.
- `radar.sql` (etapa 2): label de outro usuário e label inválida recusadas, sem deixar tema pela metade.
- `npm run build`, `npm test` e `ui-smoke`.

## Fora do escopo

Arrastar temas entre grupos, ordem manual dos grupos, classificação por IA, labels no `query_radar` do Modo IA e criação de labels dentro do Radar.

## Decisões do dono (aprovadas em 24/12/2026, como propostas)

1. **Tema com duas labels:** aparecer nos dois grupos (proposto) ou permitir só uma label por tema.
2. **Ordem dos grupos:** alfabética (proposto) ou grupos com críticos primeiro.
3. **Etapa 2:** entrar junto (proposto) ou deixar para depois.
