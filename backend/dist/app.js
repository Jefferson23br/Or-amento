"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildApp = buildApp;
const fastify_1 = __importDefault(require("fastify"));
const cors_1 = __importDefault(require("@fastify/cors"));
const jwt_1 = __importDefault(require("@fastify/jwt"));
const sensible_1 = __importDefault(require("@fastify/sensible"));
const env_1 = require("./config/env");
const auth_1 = require("./plugins/auth");
const routes_1 = require("./modules/system/routes");
const routes_2 = require("./modules/auth/routes");
const routes_3 = require("./modules/clients/routes");
const routes_4 = require("./modules/quotes/routes");
const routes_5 = require("./modules/users/routes");
function buildApp() {
    const app = (0, fastify_1.default)({
        logger: true,
    });
    const envOrigins = (env_1.env.CORS_ORIGINS ?? "")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean);
    const allowedOrigins = new Set([
        env_1.env.FRONTEND_URL,
        ...envOrigins,
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]);
    app.register(cors_1.default, {
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.has(origin)) {
                callback(null, true);
                return;
            }
            callback(new Error("Origin nao permitida pelo CORS."), false);
        },
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
        credentials: true,
    });
    app.register(jwt_1.default, {
        secret: env_1.env.JWT_SECRET,
    });
    app.register(sensible_1.default);
    app.register(auth_1.authPlugin);
    app.register(routes_1.systemRoutes, { prefix: "/system" });
    app.register(routes_2.authRoutes, { prefix: "/auth" });
    app.register(routes_5.userRoutes, { prefix: "/users" });
    app.register(routes_3.clientRoutes, { prefix: "/clients" });
    app.register(routes_4.quoteRoutes, { prefix: "/quotes" });
    return app;
}
