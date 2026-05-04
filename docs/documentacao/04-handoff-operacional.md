# Handoff Operacional

> Para **histórico técnico, estrutura de pastas e alterações recentes** no código, ver também `07-handoff-desenvolvimento-e-historico.md`.

## Objetivo

Garantir continuidade do projeto entre dois computadores usando Cursor, sem depender de sincronizacao por GitHub.

## Estado atual (checkpoint)

- Escopo do produto documentado em `docs/`.
- Operacao de deploy documentada em `docs/documentacao/01-deploy-producao-vps-hostinger.md`.
- Publicacao via SCP documentada em `docs/documentacao/02-scp-e-estrutura-backend.md`.
- Changelog ativo em `docs/documentacao/03-changelog.md`.
- Estrutura inicial do backend criada em `backend/` (Fastify, Prisma, JWT e rotas MVP iniciais).
- Estrutura inicial do frontend criada em `frontend/` com login e consumo da API de producao.

## Dados de infraestrutura

- VPS IP: `203.0.113.10`
- Dominio API: `api.example.com`
- Frontend temporario: `https://meu-site.example.com/`

## Credenciais de banco (checkpoint atual)

- DB name: `orcamento`
- DB user: `appuser`
- DB host: `203.0.113.10`
- DB port: `5432`
- DB password: `SENHA_EXEMPLO`
- DATABASE_URL: `postgresql://appuser:SENHA_EXEMPLO@203.0.113.10:5432/orcamento`

## Proxima execucao recomendada

1. Estruturar pasta `backend/` local.
2. Subir backend para `/srv/orcamento/backend` via SCP.
3. Configurar `.env` de producao.
4. Subir processo no PM2.
5. Configurar e validar Nginx + TLS.
6. Publicar `frontend/dist` e validar login/interface no dominio de frontend.

## Checklist de retomada em outro computador

1. Abrir este arquivo primeiro.
2. Ler `03-changelog.md` para ultimo estado.
3. Confirmar se houve deploy parcial na VPS.
4. Executar somente o proximo passo pendente.
5. Ao concluir, atualizar `03-changelog.md` e este handoff.

## Pendencias conhecidas

- Integrar modulo de orcamentos no frontend com formulario completo e status.
- Publicar frontend final no host e ajustar CORS para dominio definitivo.

## Nota rapida (TypeScript / ambiente)

- Apos clonar ou copiar o projeto, correr `npm install` em `backend/` e em `frontend/` antes de confiar nos diagnostics do editor sobre `tsconfig`.
- Detalhes: `documentacao/03-changelog.md` (entrada 2026-05-04 TypeScript) e `documentacao/01-deploy-producao-vps-hostinger.md` (secção build na VPS).

## Template rapido para nova passagem de contexto

```text
Data:
Computador:
O que foi feito:
O que ficou pendente:
Comandos executados:
Resultado dos testes:
Proximo passo imediato:
```
