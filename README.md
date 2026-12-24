# Torre de Controle

Validação navegável do MVP pessoal, inspirada no visual do GSA. React, TypeScript e Vite.

`npm install`, `npm run dev` e `npm run build`.

Veja [escopo](docs-internas/ESCOPO.md) e [design system](docs-internas/DESIGN_SYSTEM.md).

O [Modo IA](docs-internas/MODO_IA.md) avalia tarefas em linguagem natural e gerencia tarefas e labels usando OpenRouter gratuito, com histórico e desfazer. Organização de agenda fica fora do agente nesta etapa.

Esta versão usa Supabase Auth e PostgreSQL para tarefas, reservas, jornada e tema. O usuário entra com e-mail e senha; uma conta nova exige confirmação por e-mail. Google Agenda e Google Tasks são integrações opcionais, configuradas em Configurações. As demonstrações antigas do localStorage não são importadas para a conta.

Projeto: [Torre de Controle](https://supabase.com/dashboard/project/nvxwqrpztecrvrxoddxf), na região São Paulo. As seis tabelas `torre_` têm RLS por usuário. O cliente usa apenas a chave pública publishable. Nunca adicionar chaves secretas ao frontend.

Criar uma conta pela tela inicial, confirmar o e-mail e entrar. O envio de confirmação usa as configurações padrão do Supabase; configurar Site URL e Redirect URLs no painel de Auth antes de usar links de confirmação em produção. Nenhuma conta ou senha foi criada pelo agente.

GitHub Pages: publicar a pasta `docs` da branch `main`. Publicar com `npm run build` e `npm run publish:docs`. A publicação atual usa esse modo para não exigir permissão de criação de workflows.

Documentação interna (escopo, design system, decisões, evidências) fica em [docs-internas](docs-internas/). Backup e restauração do banco: [RESTAURAR.md](docs-internas/RESTAURAR.md).
