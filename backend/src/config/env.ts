import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(3001),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(8),
  JWT_REFRESH_SECRET: z.string().min(8),
  FRONTEND_URL: z.string().url(),
  CORS_ORIGINS: z.string().optional(),
  API_BASE_URL: z.string().url(),
  UPLOAD_ROOT: z.string().min(1),
  /** Limite por arquivo no multipart (MB). Alinhar Nginx client_max_body_size e Cloudflare. */
  MAX_UPLOAD_MB: z.coerce.number().min(1).max(500).default(100),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Fail-fast para evitar subir API com configuração incompleta.
  console.error("Variáveis de ambiente inválidas:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
