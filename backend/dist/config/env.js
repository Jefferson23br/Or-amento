"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
require("dotenv/config");
const zod_1 = require("zod");
const envSchema = zod_1.z.object({
    NODE_ENV: zod_1.z.enum(["development", "test", "production"]).default("development"),
    PORT: zod_1.z.coerce.number().default(3001),
    DATABASE_URL: zod_1.z.string().min(1),
    JWT_SECRET: zod_1.z.string().min(8),
    JWT_REFRESH_SECRET: zod_1.z.string().min(8),
    FRONTEND_URL: zod_1.z.string().url(),
    CORS_ORIGINS: zod_1.z.string().optional(),
    API_BASE_URL: zod_1.z.string().url(),
    UPLOAD_ROOT: zod_1.z.string().min(1),
    /** Limite por arquivo no multipart (MB). Alinhar Nginx client_max_body_size e Cloudflare. */
    MAX_UPLOAD_MB: zod_1.z.coerce.number().min(1).max(500).default(100),
});
const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
    // Fail-fast para evitar subir API com configuração incompleta.
    console.error("Variáveis de ambiente inválidas:", parsed.error.flatten().fieldErrors);
    process.exit(1);
}
exports.env = parsed.data;
