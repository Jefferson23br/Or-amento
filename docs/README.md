# Documentacao do Escopo - SaaS de Orcamentos Inteligentes

Este diretorio consolida a implementacao documental do escopo aprovado.

## Conteudo

- `01-rbac-matriz.md`: matriz de permissoes por perfil, menu, acao e campo.
- `02-modelo-dados-e-validacoes.md`: entidades, relacionamentos, status e regras de validacao.
- `03-backlog-mvp-90-dias.md`: backlog priorizado, criterios de aceite e cronograma de entrega.
- `04-arquitetura-deploy-seguranca.md`: arquitetura de deploy, seguranca, backup e organizacao de arquivos.
- `documentacao/01-deploy-producao-vps-hostinger.md`: guia de deploy em producao (PM2, Nginx, CORS, TLS).
- `documentacao/02-scp-e-estrutura-backend.md`: fluxo de publicacao manual via SCP.
- `documentacao/03-changelog.md`: historico de mudancas operacionais.
- `documentacao/04-handoff-operacional.md`: continuidade entre computadores (checkpoint operacional).
- `documentacao/07-handoff-desenvolvimento-e-historico.md`: **handoff técnico completo** (pastas, alterações, fluxo entre máquinas, checklist).

## Ordem de uso recomendada

1. Validar permissoes no `01-rbac-matriz.md`.
2. Confirmar regras de negocio no `02-modelo-dados-e-validacoes.md`.
3. Planejar execucao em sprints no `03-backlog-mvp-90-dias.md`.
4. Preparar infraestrutura com `04-arquitetura-deploy-seguranca.md`.
5. Operar deploy e continuidade em `documentacao/`.

Nota: o guia de deploy (`documentacao/01-deploy-producao-vps-hostinger.md`) explica que o **build do backend** (`npm run build`) precisa de **devDependencies** instaladas na VPS se compilar lá; o changelog regista ajustes recentes de TypeScript (`vite-env.d.ts`, tsconfig).
