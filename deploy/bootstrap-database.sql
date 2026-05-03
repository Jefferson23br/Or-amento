-- Bootstrap PostgreSQL (alinhado ao Prisma). Base típica já tem o schema "public".
--
-- Erros evitados:
--   - CREATE SCHEMA public → "schema public already exists"
--   - CREATE TYPE duplicado → tipos criados só se ainda não existirem
--
-- Uso: psql -h HOST -p PORTA -U postgres -d NOME_BD -f bootstrap-database.sql
--
-- Precisa do role appuser criado antes, ex.:
--   CREATE USER appuser WITH PASSWORD '...';
--   (e direitos na base)

COMMENT ON SCHEMA public IS 'standard public schema';

-- Tipos enum (idempotente)
DO $$ BEGIN
  CREATE TYPE public."AttachmentType" AS ENUM (
    'ORCAMENTO_APROVADO', 'COMPROVANTE', 'ARTE_ORCAMENTO', 'ARQUIVO_GERAL');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public."QuoteStatus" AS ENUM (
    'INICIADO', 'PARADO', 'ENVIADO_ANALISE', 'RECUSADO', 'APROVADO');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public."UserRole" AS ENUM ('MASTER', 'GESTOR', 'REPRESENTANTE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

GRANT USAGE ON SCHEMA public TO appuser;
GRANT USAGE ON TYPE public."AttachmentType" TO appuser;
GRANT USAGE ON TYPE public."QuoteStatus" TO appuser;
GRANT USAGE ON TYPE public."UserRole" TO appuser;

CREATE TABLE IF NOT EXISTS public._prisma_migrations (
  id varchar(36) NOT NULL,
  checksum varchar(64) NOT NULL,
  finished_at timestamptz NULL,
  migration_name varchar(255) NOT NULL,
  logs text NULL,
  rolled_back_at timestamptz NULL,
  started_at timestamptz DEFAULT now() NOT NULL,
  applied_steps_count int4 DEFAULT 0 NOT NULL,
  CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id)
);
ALTER TABLE public._prisma_migrations OWNER TO appuser;
GRANT ALL ON TABLE public._prisma_migrations TO appuser;

CREATE TABLE IF NOT EXISTS public.users (
  id text NOT NULL,
  "name" text NOT NULL,
  email text NOT NULL,
  password_hash text NOT NULL,
  "role" public."UserRole" NOT NULL,
  active bool DEFAULT true NOT NULL,
  created_at timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at timestamp(3) NOT NULL,
  CONSTRAINT users_pkey PRIMARY KEY (id)
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON public.users USING btree (email);
ALTER TABLE public.users OWNER TO appuser;
GRANT ALL ON TABLE public.users TO appuser;

CREATE TABLE IF NOT EXISTS public.clients (
  id text NOT NULL,
  "name" text NOT NULL,
  "document" text NULL,
  email text NULL,
  phone text NULL,
  address text NULL,
  owner_user_id text NOT NULL,
  active bool DEFAULT true NOT NULL,
  created_at timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at timestamp(3) NOT NULL,
  CONSTRAINT clients_pkey PRIMARY KEY (id),
  CONSTRAINT clients_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES public.users(id) ON DELETE RESTRICT ON UPDATE CASCADE
);
ALTER TABLE public.clients OWNER TO appuser;
GRANT ALL ON TABLE public.clients TO appuser;

CREATE TABLE IF NOT EXISTS public.quotes (
  id text NOT NULL,
  quote_number text NOT NULL,
  client_id text NOT NULL,
  seller_user_id text NOT NULL,
  created_by text NOT NULL,
  created_at timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at timestamp(3) NOT NULL,
  delivery_location text NULL,
  payment_method text NULL,
  order_notes text NULL,
  delivery_deadline timestamp(3) NULL,
  status public."QuoteStatus" DEFAULT 'INICIADO'::"QuoteStatus" NOT NULL,
  status_changed_at timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  approved_at timestamp(3) NULL,
  deleted_at timestamp(3) NULL,
  CONSTRAINT quotes_pkey PRIMARY KEY (id),
  CONSTRAINT quotes_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT quotes_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT quotes_seller_user_id_fkey FOREIGN KEY (seller_user_id) REFERENCES public.users(id) ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_quotes_seller_created ON public.quotes USING btree (seller_user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_quotes_status_created ON public.quotes USING btree (status, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS quotes_quote_number_key ON public.quotes USING btree (quote_number);
ALTER TABLE public.quotes OWNER TO appuser;
GRANT ALL ON TABLE public.quotes TO appuser;

CREATE TABLE IF NOT EXISTS public.system_logs (
  id text NOT NULL,
  event_type text NOT NULL,
  entity text NOT NULL,
  entity_id text NULL,
  description text NOT NULL,
  before_data jsonb NULL,
  after_data jsonb NULL,
  actor_user_id text NOT NULL,
  ip_address text NULL,
  created_at timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  CONSTRAINT system_logs_pkey PRIMARY KEY (id),
  CONSTRAINT system_logs_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES public.users(id) ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_system_logs_entity ON public.system_logs USING btree (entity, entity_id, created_at);
ALTER TABLE public.system_logs OWNER TO appuser;
GRANT ALL ON TABLE public.system_logs TO appuser;

CREATE TABLE IF NOT EXISTS public.quote_attachments (
  id text NOT NULL,
  quote_id text NOT NULL,
  attachment_type public."AttachmentType" NOT NULL,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes int8 NOT NULL,
  storage_path text NOT NULL,
  uploaded_by text NOT NULL,
  uploaded_at timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  is_active bool DEFAULT true NOT NULL,
  file_url text NULL,
  CONSTRAINT quote_attachments_pkey PRIMARY KEY (id),
  CONSTRAINT quote_attachments_quote_id_fkey FOREIGN KEY (quote_id) REFERENCES public.quotes(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT quote_attachments_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES public.users(id) ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_attachments_quote_type ON public.quote_attachments USING btree (quote_id, attachment_type);
ALTER TABLE public.quote_attachments OWNER TO appuser;
GRANT ALL ON TABLE public.quote_attachments TO appuser;

-- Migração leve: tabelas antigas sem file_url
ALTER TABLE public.quote_attachments ADD COLUMN IF NOT EXISTS file_url text;

CREATE TABLE IF NOT EXISTS public.quote_status_history (
  id text NOT NULL,
  quote_id text NOT NULL,
  from_status public."QuoteStatus" NULL,
  to_status public."QuoteStatus" NOT NULL,
  reason text NULL,
  changed_by text NOT NULL,
  changed_at timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
  CONSTRAINT quote_status_history_pkey PRIMARY KEY (id),
  CONSTRAINT quote_status_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES public.users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT quote_status_history_quote_id_fkey FOREIGN KEY (quote_id) REFERENCES public.quotes(id) ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_status_history_quote ON public.quote_status_history USING btree (quote_id, changed_at);
ALTER TABLE public.quote_status_history OWNER TO appuser;
GRANT ALL ON TABLE public.quote_status_history TO appuser;

-- PostgreSQL 15+: podes executar manualmente se existir o role:
-- GRANT ALL ON SCHEMA public TO pg_database_owner;

GRANT USAGE ON SCHEMA public TO public;
