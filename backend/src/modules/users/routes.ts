import { FastifyInstance } from "fastify";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "../../lib/prisma";

const createUserSchema = z.object({
  name: z.string().min(3),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.nativeEnum(UserRole),
});

const updateRoleSchema = z.object({
  role: z.nativeEnum(UserRole),
});

const updateActiveSchema = z.object({
  active: z.boolean(),
});

const updateUserPasswordSchema = z.object({
  password: z.string().min(6),
});

const updateMyProfileSchema = z
  .object({
    name: z.string().min(3).optional(),
    email: z.string().email().optional(),
    currentPassword: z.string().min(6).optional(),
    newPassword: z.string().min(6).optional(),
  })
  .refine(
    (data) =>
      !data.newPassword || (!!data.currentPassword && data.currentPassword.length >= 6),
    {
      message: "Informe a senha atual para definir uma nova senha.",
      path: ["currentPassword"],
    },
  );

export async function userRoutes(app: FastifyInstance) {
  app.put("/me", { preHandler: [app.authenticate] }, async (request) => {
    const body = updateMyProfileSchema.parse(request.body);
    const actor = request.authUser!;

    const current = await prisma.user.findUnique({ where: { id: actor.sub } });
    if (!current) {
      throw app.httpErrors.notFound("Usuario nao encontrado.");
    }

    if (body.email && body.email !== current.email) {
      const emailExists = await prisma.user.findUnique({ where: { email: body.email } });
      if (emailExists) {
        throw app.httpErrors.conflict("E-mail ja cadastrado.");
      }
    }

    if (body.newPassword) {
      const ok = body.currentPassword
        ? await bcrypt.compare(body.currentPassword, current.passwordHash)
        : false;
      if (!ok) {
        throw app.httpErrors.badRequest("Senha atual invalida.");
      }
    }

    const updated = await prisma.user.update({
      where: { id: actor.sub },
      data: {
        ...(body.name ? { name: body.name } : {}),
        ...(body.email ? { email: body.email } : {}),
        ...(body.newPassword ? { passwordHash: await bcrypt.hash(body.newPassword, 10) } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        createdAt: true,
      },
    });

    await prisma.systemLog.create({
      data: {
        eventType: "USER_PROFILE_UPDATED",
        entity: "user",
        entityId: updated.id,
        description: `Perfil atualizado pelo proprio usuario ${updated.email}`,
        actorUserId: actor.sub,
      },
    });

    return updated;
  });

  app.get(
    "/",
    { preHandler: [app.authorizeRoles([UserRole.MASTER])] },
    async () => {
      return prisma.user.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          active: true,
          createdAt: true,
        },
      });
    },
  );

  app.post(
    "/",
    { preHandler: [app.authorizeRoles([UserRole.MASTER])] },
    async (request, reply) => {
      const body = createUserSchema.parse(request.body);
      const actor = request.authUser!;
      const exists = await prisma.user.findUnique({ where: { email: body.email } });
      if (exists) {
        throw app.httpErrors.conflict("E-mail ja cadastrado.");
      }

      const passwordHash = await bcrypt.hash(body.password, 10);
      const user = await prisma.user.create({
        data: {
          name: body.name,
          email: body.email,
          passwordHash,
          role: body.role,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          active: true,
          createdAt: true,
        },
      });

      await prisma.systemLog.create({
        data: {
          eventType: "USER_CREATED",
          entity: "user",
          entityId: user.id,
          description: `Usuario ${user.email} criado com perfil ${user.role}`,
          actorUserId: actor.sub,
        },
      });

      return reply.code(201).send(user);
    },
  );

  app.put(
    "/:id/role",
    { preHandler: [app.authorizeRoles([UserRole.MASTER])] },
    async (request) => {
      const params = z.object({ id: z.string().uuid() }).parse(request.params);
      const body = updateRoleSchema.parse(request.body);
      const actor = request.authUser!;

      const current = await prisma.user.findUnique({ where: { id: params.id } });
      if (!current) {
        throw app.httpErrors.notFound("Usuario nao encontrado.");
      }

      const updated = await prisma.user.update({
        where: { id: params.id },
        data: { role: body.role },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          active: true,
          createdAt: true,
        },
      });

      await prisma.systemLog.create({
        data: {
          eventType: "USER_ROLE_UPDATED",
          entity: "user",
          entityId: updated.id,
          description: `Perfil do usuario ${updated.email} alterado para ${updated.role}`,
          beforeData: { role: current.role },
          afterData: { role: updated.role },
          actorUserId: actor.sub,
        },
      });

      return updated;
    },
  );

  app.put(
    "/:id/active",
    { preHandler: [app.authorizeRoles([UserRole.MASTER])] },
    async (request) => {
      const params = z.object({ id: z.string().uuid() }).parse(request.params);
      const body = updateActiveSchema.parse(request.body);
      const actor = request.authUser!;

      const current = await prisma.user.findUnique({ where: { id: params.id } });
      if (!current) {
        throw app.httpErrors.notFound("Usuario nao encontrado.");
      }
      if (current.id === actor.sub && !body.active) {
        throw app.httpErrors.badRequest("Nao e permitido desativar o proprio usuario.");
      }

      const updated = await prisma.user.update({
        where: { id: params.id },
        data: { active: body.active },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          active: true,
          createdAt: true,
        },
      });

      await prisma.systemLog.create({
        data: {
          eventType: "USER_ACTIVE_UPDATED",
          entity: "user",
          entityId: updated.id,
          description: `Status do usuario ${updated.email} alterado para ${updated.active ? "ATIVO" : "INATIVO"}`,
          beforeData: { active: current.active },
          afterData: { active: updated.active },
          actorUserId: actor.sub,
        },
      });

      return updated;
    },
  );

  app.put(
    "/:id/password",
    { preHandler: [app.authorizeRoles([UserRole.MASTER])] },
    async (request) => {
      const params = z.object({ id: z.string().uuid() }).parse(request.params);
      const body = updateUserPasswordSchema.parse(request.body);
      const actor = request.authUser!;

      const current = await prisma.user.findUnique({ where: { id: params.id } });
      if (!current) {
        throw app.httpErrors.notFound("Usuario nao encontrado.");
      }

      const passwordHash = await bcrypt.hash(body.password, 10);
      await prisma.user.update({
        where: { id: params.id },
        data: { passwordHash },
      });

      await prisma.systemLog.create({
        data: {
          eventType: "USER_PASSWORD_RESET",
          entity: "user",
          entityId: params.id,
          description: `Senha redefinida pelo Master para ${current.email}`,
          actorUserId: actor.sub,
        },
      });

      return { ok: true };
    },
  );
}
