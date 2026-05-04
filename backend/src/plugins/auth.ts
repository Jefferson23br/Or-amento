import fp from "fastify-plugin";
import { FastifyRequest } from "fastify";
import { MenuPermission, UserRole } from "@prisma/client";
import { AuthUser } from "../types";
import { prisma } from "../lib/prisma";
import { hasMenuPermission } from "../lib/permissions";

declare module "fastify" {
  interface FastifyRequest {
    authUser?: AuthUser;
  }
}

function extractBearerToken(request: FastifyRequest): string | null {
  const authHeader = request.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }

  return authHeader.replace("Bearer ", "");
}

export const authPlugin = fp(async (fastify) => {
  fastify.decorate(
    "authenticate",
    async (request: FastifyRequest): Promise<void> => {
      const token = extractBearerToken(request);

      if (!token) {
        throw fastify.httpErrors.unauthorized("Token ausente.");
      }

      const decoded = await fastify.jwt.verify<AuthUser>(token);
      request.authUser = decoded;
    },
  );

  fastify.decorate(
    "authorizeRoles",
    (allowedRoles: UserRole[]) =>
      async (request: FastifyRequest): Promise<void> => {
        await fastify.authenticate(request);

        if (!request.authUser || !allowedRoles.includes(request.authUser.role)) {
          throw fastify.httpErrors.forbidden("Sem permissao para essa operacao.");
        }
      },
  );

  fastify.decorate(
    "authorizeMenuPermission",
    (requiredPermission: MenuPermission) =>
      async (request: FastifyRequest): Promise<void> => {
        await fastify.authenticate(request);
        const authUser = request.authUser!;
        const dbUser = await prisma.user.findUnique({
          where: { id: authUser.sub },
          select: { role: true, menuPermissions: true, active: true },
        });
        if (!dbUser || !dbUser.active) {
          throw fastify.httpErrors.unauthorized("Usuario inativo ou inexistente.");
        }
        if (!hasMenuPermission(dbUser.role, dbUser.menuPermissions, requiredPermission)) {
          throw fastify.httpErrors.forbidden("Sem permissao para acessar este menu.");
        }
      },
  );
});

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest) => Promise<void>;
    authorizeRoles: (
      allowedRoles: UserRole[],
    ) => (request: FastifyRequest) => Promise<void>;
    authorizeMenuPermission: (
      requiredPermission: MenuPermission,
    ) => (request: FastifyRequest) => Promise<void>;
  }
}
