import { FastifyInstance } from "fastify";
import { prisma } from "../../lib/prisma";

export async function systemRoutes(app: FastifyInstance) {
  app.get("/health", async () => {
    const now = new Date().toISOString();
    return { status: "ok", service: "orcamento-backend", now };
  });

  app.get(
    "/me",
    {
      preHandler: [app.authenticate],
    },
    async (request) => {
      const user = await prisma.user.findUnique({
        where: { id: request.authUser!.sub },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          active: true,
          menuPermissions: true,
          uiPermissions: true,
        },
      });

      if (!user) {
        throw app.httpErrors.notFound("Usuario nao encontrado.");
      }

      return user;
    },
  );
}
