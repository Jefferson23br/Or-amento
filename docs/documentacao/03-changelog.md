# Changelog do Projeto

## Formato

- Data: `AAAA-MM-DD`
- Autor/maquina: identificar qual computador executou.
- Tipo: feat, fix, docs, infra, chore.
- Impacto: backend, frontend, deploy, dados.
- Proximo passo: acao imediata recomendada.

---

## 2026-05-03

- Autor/maquina: documentação consolidada (Cursor)
- Tipo: docs
- Impacto: docs, continuidade entre máquinas
- Mudancas:
  - Criado `docs/documentacao/07-handoff-desenvolvimento-e-historico.md`: handoff técnico (estrutura do repo, backend/frontend, deploy, correções conhecidas, checklist, template de passagem).
  - Atualizado `docs/README.md` com referência ao novo handoff.
  - `04-handoff-operacional.md` passa a apontar para o documento `07` como complemento.
- Proximo passo:
  - Em cada sessão relevante, preencher o template no fim do ficheiro `07` e/ou uma entrada nova neste changelog.

---

## 2026-04-30

- Autor/maquina: Cursor (computador principal)
- Tipo: docs, infra
- Impacto: deploy, operacao
- Mudancas:
  - Criada pasta `docs/documentacao`.
  - Criado guia de deploy producao com VPS + PM2 + Nginx + CORS temporario.
  - Criado guia de SCP para publicacao manual de backend.
  - Criado handoff operacional para continuidade entre computadores.
  - Registradas credenciais reais do PostgreSQL no deploy e handoff para continuidade entre maquinas.
  - Criada estrutura inicial de codigo do backend em `backend/` com Fastify + Prisma + JWT.
  - Implementados endpoints base de health, autenticacao, clientes e orcamentos.
  - Configurados scripts de build, start, migrate e seed de usuario master.
  - Criado frontend em `frontend/` (Vite + React + TypeScript) para validacao por interface.
  - Implementadas telas de login, sessao, criacao/listagem de clientes e listagem de orcamentos.
  - Ajustado guia de deploy para entrypoint real `dist/server.js` e publicacao do frontend estatico.
- Proximo passo:
  - Publicar `frontend/dist` na hospedagem e validar fluxo pela interface web.

