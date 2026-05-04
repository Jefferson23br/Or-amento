import { FastifyInstance } from "fastify";
import { MenuPermission, UserRole } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../lib/prisma";

const createClientSchema = z.object({
  name: z.string().min(3),
  document: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
});

const updateClientSchema = createClientSchema.partial();

export async function clientRoutes(app: FastifyInstance) {
  app.get(
    "/",
    { preHandler: [app.authorizeMenuPermission(MenuPermission.ORCAMENTOS)] },
    async (request) => {
      const user = request.authUser!;
      const search = z
        .object({ search: z.string().optional() })
        .parse(request.query);

      const where =
        user.role === UserRole.REPRESENTANTE
          ? {
              ownerUserId: user.sub,
              active: true,
              name: search.search ? { contains: search.search, mode: "insensitive" as const } : undefined,
            }
          : {
              active: true,
              name: search.search ? { contains: search.search, mode: "insensitive" as const } : undefined,
            };

      return prisma.client.findMany({
        where,
        orderBy: { createdAt: "desc" },
      });
    },
  );

  app.post(
    "/",
    { preHandler: [app.authorizeMenuPermission(MenuPermission.ORCAMENTOS)] },
    async (request, reply) => {
      const body = createClientSchema.parse(request.body);
      const user = request.authUser!;

      const client = await prisma.client.create({
        data: {
          ...body,
          ownerUserId: user.sub,
        },
      });

      await prisma.systemLog.create({
        data: {
          eventType: "CLIENT_CREATED",
          entity: "client",
          entityId: client.id,
          description: `Cliente ${client.name} criado`,
          actorUserId: user.sub,
        },
      });

      return reply.code(201).send(client);
    },
  );

  app.put(
    "/:id",
    { preHandler: [app.authorizeMenuPermission(MenuPermission.ORCAMENTOS)] },
    async (request) => {
      const params = z.object({ id: z.string().uuid() }).parse(request.params);
      const body = updateClientSchema.parse(request.body);
      const user = request.authUser!;

      const current = await prisma.client.findUnique({ where: { id: params.id } });
      if (!current || !current.active) {
        throw app.httpErrors.notFound("Cliente nao encontrado.");
      }

      if (user.role === UserRole.REPRESENTANTE && current.ownerUserId !== user.sub) {
        throw app.httpErrors.forbidden("Sem permissao para editar este cliente.");
      }

      const updated = await prisma.client.update({
        where: { id: params.id },
        data: body,
      });

      await prisma.systemLog.create({
        data: {
          eventType: "CLIENT_UPDATED",
          entity: "client",
          entityId: updated.id,
          description: `Cliente ${updated.name} atualizado`,
          beforeData: current,
          afterData: updated,
          actorUserId: user.sub,
        },
      });

      return updated;
    },
  );

  app.delete(
    "/:id",
    { preHandler: [app.authorizeMenuPermission(MenuPermission.ORCAMENTOS)] },
    async (request, reply) => {
      const params = z.object({ id: z.string().uuid() }).parse(request.params);
      const user = request.authUser!;

      const current = await prisma.client.findUnique({ where: { id: params.id } });
      if (!current || !current.active) {
        throw app.httpErrors.notFound("Cliente nao encontrado.");
      }

      if (user.role !== UserRole.GESTOR && user.role !== UserRole.MASTER) {
        throw app.httpErrors.forbidden("Apenas Gestor ou Master podem excluir clientes.");
      }

      const deleted = await prisma.client.update({
        where: { id: params.id },
        data: { active: false },
      });

      await prisma.systemLog.create({
        data: {
          eventType: "CLIENT_DELETED",
          entity: "client",
          entityId: deleted.id,
          description: `Cliente ${deleted.name} inativado`,
          beforeData: current,
          afterData: deleted,
          actorUserId: user.sub,
        },
      });

      return reply.code(204).send();
    },
  );
}
