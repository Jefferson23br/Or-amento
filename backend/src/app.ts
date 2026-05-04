import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import sensible from "@fastify/sensible";
import { MenuPermission } from "@prisma/client";
import { env } from "./config/env";
import { authPlugin } from "./plugins/auth";
import { systemRoutes } from "./modules/system/routes";
import { authRoutes } from "./modules/auth/routes";
import { clientRoutes } from "./modules/clients/routes";
import { postQuoteMultipartUpload, quoteRoutes } from "./modules/quotes/routes";
import { userRoutes } from "./modules/users/routes";

export async function buildApp() {
  const app = Fastify({
    logger: true,
    bodyLimit: env.MAX_UPLOAD_MB * 1024 * 1024,
  });

  const envOrigins = (env.CORS_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  /** Sempre permitir Vite/preview local ao testar frontend em localhost contra API em producao. */
  const localDevOrigins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
  ];

  const allowedOrigins = new Set<string>([
    env.FRONTEND_URL,
    ...envOrigins,
    ...localDevOrigins,
  ]);

  await app.register(cors, {
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      if (allowedOrigins.has(origin)) {
        /* Com credentials: true o browser exige Allow-Origin igual ao Origin (nao pode ser *). */
        callback(null, origin);
        return;
      }
      app.log.warn({ origin }, "CORS: origem nao permitida (defina CORS_ORIGINS no .env da API).");
      callback(new Error("Origin nao permitida pelo CORS."), false);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Accept", "X-Requested-With"],
    credentials: true,
    maxAge: 86400,
  });

  await app.register(jwt, {
    secret: env.JWT_SECRET,
  });
  await app.register(sensible);

  await app.register(multipart, {
    limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024 },
    throwFileSizeLimit: true,
  });

  await app.register(authPlugin);

  await app.register(systemRoutes, { prefix: "/system" });
  await app.register(authRoutes, { prefix: "/auth" });
  await app.register(userRoutes, { prefix: "/users" });
  await app.register(clientRoutes, { prefix: "/clients" });
  await app.register(quoteRoutes, { prefix: "/quotes" });

  /**
   * Alias na raiz (sem prefixo /quotes/.../): alguns reverse proxies ou regras antigas
   * devolvem 404 em paths profundos; este endpoint repete o mesmo upload.
   */
  app.get("/quote-upload/:id", { preHandler: [app.authorizeMenuPermission(MenuPermission.ORCAMENTOS)] }, async () => ({
    ok: true,
    usePost: "multipart com attachmentType + file",
    twin: "POST /quotes/:id/upload",
  }));

  app.post("/quote-upload/:id", { preHandler: [app.authorizeMenuPermission(MenuPermission.ORCAMENTOS)] }, async (request, reply) => {
    await postQuoteMultipartUpload(app, request, reply);
  });

  /**
   * Respostas de erro com CORS: se o Nginx devolver 413/502 sem cabecalhos, o browser acusa CORS.
   * Aqui garantimos Allow-Origin nas excecoes que ainda chegam ao Node.
   */
  app.setErrorHandler((error: unknown, request, reply) => {
    const origin = request.headers.origin;
    if (typeof origin === "string" && allowedOrigins.has(origin)) {
      reply.header("Access-Control-Allow-Origin", origin);
      reply.header("Access-Control-Allow-Credentials", "true");
      reply.header("Vary", "Origin");
    }
    const err = error as { statusCode?: number; message?: string; validation?: unknown };
    if (err.validation) {
      reply.status(400).send({ message: "Dados invalidos." });
      return;
    }
    const status =
      typeof err.statusCode === "number" && err.statusCode >= 400 && err.statusCode < 600
        ? err.statusCode
        : 500;
    const message =
      status >= 500 ? "Erro interno no servidor." : (err.message || "Erro na requisicao.");
    reply.status(status).send({ message });
  });

  return app;
}
