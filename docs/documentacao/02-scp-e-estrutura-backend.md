# SCP e Estrutura de Publicacao (sem GitHub)

## Regra operacional

Este projeto usa publicacao manual via SCP para a VPS. Apenas backend sera enviado.

## Estrutura local sugerida

- `backend/` -> codigo da API
- `docs/` -> documentacao

## Estrutura remota na VPS

- `/srv/orcamento/backend`
- `/srv/orcamento/storage`
- `/srv/orcamento/logs`

## Comandos SCP (Windows PowerShell)

Enviar backend completo:

```powershell
scp -r .\backend\* usuario@203.0.113.10:/srv/orcamento/backend/
```

Enviar apenas build:

```powershell
scp -r .\backend\dist\* usuario@203.0.113.10:/srv/orcamento/backend/dist/
```

Enviar arquivo de ambiente:

```powershell
scp .\backend\.env usuario@203.0.113.10:/srv/orcamento/backend/.env
```

## Fluxo de deploy manual recomendado

1. Build local do backend.
2. SCP dos arquivos para `/srv/orcamento/backend`.
3. Rodar instalacao/atualizacao de dependencias na VPS.
4. Reiniciar servico no PM2.
5. Teste de healthcheck e endpoint principal.

## Script manual na VPS (apos SCP)

```bash
cd /srv/orcamento/backend
npm install --omit=dev
pm2 restart orcamento-backend
pm2 logs orcamento-backend --lines 100
```

## Checkpoint anti-perda entre computadores

Sempre atualizar estes documentos antes/depois de cada alteracao:

- `docs/documentacao/03-changelog.md`
- `docs/documentacao/04-handoff-operacional.md`

Com isso, qualquer computador com Cursor continua do mesmo ponto.
