"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildApp = buildApp;
const fastify_1 = __importDefault(require("fastify"));
const cors_1 = __importDefault(require("@fastify/cors"));
const jwt_1 = __importDefault(require("@fastify/jwt"));
const multipart_1 = __importDefault(require("@fastify/multipart"));
const sensible_1 = __importDefault(require("@fastify/sensible"));
const client_1 = require("@prisma/client");
const env_1 = require("./config/env");
const auth_1 = require("./plugins/auth");
const routes_1 = require("./modules/system/routes");
const routes_2 = require("./modules/auth/routes");
const routes_3 = require("./modules/clients/routes");
const routes_4 = require("./modules/quotes/routes");
const routes_5 = require("./modules/users/routes");
async function buildApp() {
    const app = (0, fastify_1.default)({
        logger: true,
        bodyLimit: env_1.env.MAX_UPLOAD_MB * 1024 * 1024,
    });
    const envOrigins = (env_1.env.CORS_ORIGINS ?? "")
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
    const allowedOrigins = new Set([
        env_1.env.FRONTEND_URL,
        ...envOrigins,
        ...localDevOrigins,
    ]);
    await app.register(cors_1.default, {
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
    await app.register(jwt_1.default, {
        secret: env_1.env.JWT_SECRET,
    });
    await app.register(sensible_1.default);
    await app.register(multipart_1.default, {
        limits: { fileSize: env_1.env.MAX_UPLOAD_MB * 1024 * 1024 },
        throwFileSizeLimit: true,
    });
    await app.register(auth_1.authPlugin);
    await app.register(routes_1.systemRoutes, { prefix: "/system" });
    await app.register(routes_2.authRoutes, { prefix: "/auth" });
    await app.register(routes_5.userRoutes, { prefix: "/users" });
    await app.register(routes_3.clientRoutes, { prefix: "/clients" });
    await app.register(routes_4.quoteRoutes, { prefix: "/quotes" });
    /**
     * Alias na raiz (sem prefixo /quotes/.../): alguns reverse proxies ou regras antigas
     * devolvem 404 em paths profundos; este endpoint repete o mesmo upload.
     */
    app.get("/quote-upload/:id", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async () => ({
        ok: true,
        usePost: "multipart com attachmentType + file",
        twin: "POST /quotes/:id/upload",
    }));
    app.post("/quote-upload/:id", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request, reply) => {
        await (0, routes_4.postQuoteMultipartUpload)(app, request, reply);
    });
    /**
     * Respostas de erro com CORS: se o Nginx devolver 413/502 sem cabecalhos, o browser acusa CORS.
     * Aqui garantimos Allow-Origin nas excecoes que ainda chegam ao Node.
     */
    app.setErrorHandler((error, request, reply) => {
        const origin = request.headers.origin;
        if (typeof origin === "string" && allowedOrigins.has(origin)) {
            reply.header("Access-Control-Allow-Origin", origin);
            reply.header("Access-Control-Allow-Credentials", "true");
            reply.header("Vary", "Origin");
        }
        const err = error;
        if (err.validation) {
            reply.status(400).send({ message: "Dados invalidos." });
            return;
        }
        const status = typeof err.statusCode === "number" && err.statusCode >= 400 && err.statusCode < 600
            ? err.statusCode
            : 500;
        const message = status >= 500 ? "Erro interno no servidor." : (err.message || "Erro na requisicao.");
        reply.status(status).send({ message });
    });
    return app;
}
