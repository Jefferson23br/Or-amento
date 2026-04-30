import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import sensible from "@fastify/sensible";
import { env } from "./config/env";
import { authPlugin } from "./plugins/auth";
import { systemRoutes } from "./modules/system/routes";
import { authRoutes } from "./modules/auth/routes";
import { clientRoutes } from "./modules/clients/routes";
import { quoteRoutes } from "./modules/quotes/routes";
import { userRoutes } from "./modules/users/routes";

export function buildApp() {
  const app = Fastify({
    logger: true,
  });

  const envOrigins = (env.CORS_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  const allowedOrigins = new Set<string>([
    env.FRONTEND_URL,
    ...envOrigins,
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ]);

  app.register(cors, {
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

  app.register(jwt, {
    secret: env.JWT_SECRET,
  });
  app.register(sensible);

  app.register(authPlugin);

  app.register(systemRoutes, { prefix: "/system" });
  app.register(authRoutes, { prefix: "/auth" });
  app.register(userRoutes, { prefix: "/users" });
  app.register(clientRoutes, { prefix: "/clients" });
  app.register(quoteRoutes, { prefix: "/quotes" });

  return app;
}
