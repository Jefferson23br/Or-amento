# Arquitetura de Deploy, Seguranca e Arquivos

## Visao geral

- Frontend hospedado na Hostinger.
- Backend em VPS dedicada (API + servico de arquivos).
- PostgreSQL em instancia dedicada (mesma VPS com isolamento ou servidor separado).
- Estrategia de backups para banco e arquivos com rotacao.

## Topologia recomendada

```mermaid
flowchart LR
internet[Internet] --> dns[DNS]
dns --> fe[FrontendHostinger]
dns --> apiDomain[api.seudominio.com]
apiDomain --> reverseProxy[ReverseProxyNginx]
reverseProxy --> app[BackendNode]
app --> pg[(PostgreSQL)]
app --> files[StorageVPSArquivos]
app --> logs[(AuditLogs)]
```

## Ambientes

- `dev`: ambiente local da equipe.
- `staging`: homologacao com dados mascarados.
- `prod`: ambiente oficial com monitoramento e backup ativo.

## Deploy do frontend (Hostinger)

- Build estatico com Next.js (modo standalone ou export conforme necessidade de SSR).
- Publicacao via pipeline CI (branch `main` -> deploy).
- Variaveis de ambiente:
  - `NEXT_PUBLIC_API_URL`
  - `NEXT_PUBLIC_APP_ENV`

## Deploy do backend (VPS)

- Runtime Node.js LTS.
- Processo gerenciado por `pm2` ou `systemd`.
- Reverse proxy com Nginx e TLS (Let's Encrypt).
- Separar diretorios:
  - `/srv/orcamento/app` (codigo)
  - `/srv/orcamento/storage` (arquivos de negocio)
  - `/srv/orcamento/logs` (logs de aplicacao)

## Banco de dados PostgreSQL

- Acesso restrito por firewall (porta 5432 privada).
- Usuario dedicado da aplicacao com privilegios minimos.
- Migration controlada por pipeline.
- Indices para filtros de dashboard/relatorios.

## Estrutura de arquivos por orcamento (lastro documental)

Padrao de path:

- `/srv/orcamento/storage/{ano}/{mes}/{quote_number}_{quote_id}/`

Subpastas:

- `orcamento_aprovado/`
- `comprovante/`
- `arte/`
- `gerais/`

Exemplo:

- `/srv/orcamento/storage/2026/04/ORC-2026-000123_6c5.../arte/arquivo1.pdf`

Regras:

- Nome fisico com UUID + nome original sanitizado.
- Metadados sempre persistidos em `quote_attachments`.
- Nao apagar fisicamente no fluxo comum; usar inativacao logica.

## Seguranca

## Aplicacao

- JWT curto (15-30 min) + refresh token rotativo.
- Hash de senha com Argon2 ou bcrypt (custo alto).
- Controle RBAC no backend (nao apenas no frontend).
- Validacao de payload com schema (zod/joi/class-validator).
- Rate limit para login e endpoints sensiveis.

## Arquivos

- Validacao de MIME type real + extensao.
- Antiviral opcional (ClamAV) em upload para arquivos externos.
- Limite de tamanho por arquivo e por requisicao.
- Bloqueio de execucao de arquivos em diretorio de storage.

## Infra

- TLS obrigatorio (HSTS recomendado).
- Firewall liberando apenas 80/443 publicamente.
- Acesso SSH com chave, sem senha, e porta padrao protegida por fail2ban.
- Rotina de atualizacao de sistema operacional.

## Backup e recuperacao

Banco:

- Backup diario completo + WAL/incremental se possivel.
- Retencao recomendada: 30 dias (diario), 12 semanas (semanal), 12 meses (mensal).

Arquivos:

- Snapshot diario do storage para destino secundario (outra maquina/bucket).
- Verificacao de integridade semanal.

Testes de restore:

- Simulacao mensal de restauracao parcial (1 orcamento) e total (ambiente staging).
- RPO alvo: ate 24h.
- RTO alvo: ate 4h.

## Observabilidade

- Logs estruturados JSON no backend.
- Correlacao por `request_id`.
- Metricas basicas: tempo medio de resposta, erros 4xx/5xx, uso de disco.
- Alertas:
  - Disco > 80%
  - Falha de backup
  - Taxa de erro API acima do baseline

## Politica de crescimento

- Curto prazo: VPS unica com isolamento logico.
- Medio prazo: separar PostgreSQL e storage em servicos dedicados.
- Longo prazo: migrar storage local para objeto (S3 compativel), mantendo a tabela de metadados.
