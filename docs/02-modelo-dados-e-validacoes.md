# Modelo de Dados e Regras de Validacao

## Objetivo

Formalizar as entidades centrais do sistema de orcamentos, suas relacoes, regras de preenchimento e validacoes por etapa do fluxo.

## Entidades principais (PostgreSQL)

### `users`

- `id` (uuid, pk)
- `name` (varchar 120, not null)
- `email` (varchar 180, unique, not null)
- `password_hash` (varchar 255, not null)
- `role_id` (uuid, fk roles.id, not null)
- `team_id` (uuid, fk teams.id, null)
- `active` (boolean, default true)
- `created_at`, `updated_at`

### `roles`

- `id` (uuid, pk)
- `name` (varchar 40, unique, not null) -> Master, Gestor, Representante
- `description` (text)

### `permissions`

- `id` (uuid, pk)
- `resource` (varchar 60, not null)
- `action` (varchar 40, not null)
- `scope` (varchar 40, not null) -> all/team/own

### `role_permissions`

- `role_id` (uuid, fk roles.id)
- `permission_id` (uuid, fk permissions.id)
- pk composta (`role_id`, `permission_id`)

### `clients`

- `id` (uuid, pk)
- `name` (varchar 160, not null)
- `document` (varchar 20, null)
- `email` (varchar 180, null)
- `phone` (varchar 30, null)
- `address` (text, null)
- `owner_user_id` (uuid, fk users.id, not null)
- `active` (boolean, default true)
- `created_at`, `updated_at`

### `quotes`

- `id` (uuid, pk)
- `quote_number` (varchar 30, unique, not null)
- `client_id` (uuid, fk clients.id, not null)
- `seller_user_id` (uuid, fk users.id, not null)
- `created_by` (uuid, fk users.id, not null)
- `created_at` (timestamp, not null, default now)
- `delivery_location` (text, null)
- `payment_method` (varchar 80, null)
- `order_notes` (text, null)
- `delivery_deadline` (date, null)
- `status` (varchar 30, not null, default 'INICIADO')
- `status_changed_at` (timestamp, not null, default now)
- `approved_at` (timestamp, null)
- `deleted_at` (timestamp, null)
- `updated_at` (timestamp, not null, default now)

### `quote_status_history`

- `id` (uuid, pk)
- `quote_id` (uuid, fk quotes.id, not null)
- `from_status` (varchar 30, null)
- `to_status` (varchar 30, not null)
- `reason` (text, null)
- `changed_by` (uuid, fk users.id, not null)
- `changed_at` (timestamp, default now)

### `quote_attachments`

- `id` (uuid, pk)
- `quote_id` (uuid, fk quotes.id, not null)
- `attachment_type` (varchar 40, not null)
- `file_name` (varchar 255, not null)
- `mime_type` (varchar 120, not null)
- `size_bytes` (bigint, not null)
- `storage_path` (text, not null)
- `uploaded_by` (uuid, fk users.id, not null)
- `uploaded_at` (timestamp, default now)
- `is_active` (boolean, default true)

Tipos de anexo sugeridos:

- `ORCAMENTO_APROVADO`
- `COMPROVANTE`
- `ARTE_ORCAMENTO`
- `ARQUIVO_GERAL`

### `system_logs`

- `id` (uuid, pk)
- `event_type` (varchar 80, not null)
- `entity` (varchar 80, not null)
- `entity_id` (uuid, null)
- `description` (text, not null)
- `before_data` (jsonb, null)
- `after_data` (jsonb, null)
- `actor_user_id` (uuid, fk users.id, not null)
- `ip_address` (varchar 64, null)
- `created_at` (timestamp, default now)

## Relacionamentos

- Um `client` possui muitos `quotes`.
- Um `quote` possui muitos `quote_attachments`.
- Um `quote` possui muitos `quote_status_history`.
- Um `role` possui muitas permissoes via `role_permissions`.
- Um `user` cria e modifica recursos com rastreio em `system_logs`.

## Fluxo e maquina de estados

Status oficiais:

- `INICIADO` (cinza)
- `PARADO` (amarelo)
- `ENVIADO_ANALISE` (laranja)
- `RECUSADO` (vermelho)
- `APROVADO` (verde)

Transicoes recomendadas:

- `INICIADO` -> `PARADO` ou `ENVIADO_ANALISE`
- `PARADO` -> `INICIADO` ou `ENVIADO_ANALISE`
- `ENVIADO_ANALISE` -> `RECUSADO` ou `APROVADO`
- `RECUSADO` -> `INICIADO` (reabertura)
- `APROVADO` -> sem transicao para perfis comuns (somente `Master` pode alterar)

## Regras de validacao por acao

### Ao salvar rascunho

Obrigatorio:

- `quote_number`
- `client_id`
- `seller_user_id`

Demais campos podem ficar incompletos.

### Ao enviar para analise

Obrigatorio:

- `quote_number`
- `client_id`
- `delivery_location`
- `payment_method`
- `delivery_deadline`
- Pelo menos 1 anexo `ARTE_ORCAMENTO`

Validacoes extras:

- `delivery_deadline` deve ser maior/igual a data atual.
- Usuario deve ter permissao de envio no recurso `quotes`.
- Orcamento nao pode estar `APROVADO`.

### Ao aprovar

Obrigatorio:

- Status atual deve ser `ENVIADO_ANALISE`.
- Perfil do usuario: `Gestor` ou `Master`.
- Anexo `ORCAMENTO_APROVADO` deve existir.

Efeitos:

- Define `approved_at`.
- Bloqueia edicoes para perfis nao Master.

### Ao recusar

Obrigatorio:

- Status atual `ENVIADO_ANALISE`.
- Motivo de recusa (`reason`) com minimo 10 caracteres.

## Regras de anexos

- Tamanho maximo por arquivo: 25 MB.
- Tipos permitidos: pdf, png, jpg, jpeg, doc, docx, xls, xlsx.
- Nome fisico salvo com prefixo unico para evitar colisao.
- Remocao logica (`is_active=false`) para manter trilha historica.

## Indices recomendados

- `quotes(status, created_at desc)`
- `quotes(seller_user_id, created_at desc)`
- `quotes(client_id)`
- `quote_attachments(quote_id, attachment_type)`
- `system_logs(entity, entity_id, created_at desc)`

## Regras de SLA

- Orcamentos em `INICIADO` com mais de 15 dias sem conclusao devem ser destacados.
- Campo derivado recomendado no backend: `is_overdue_started` (boolean calculado).
