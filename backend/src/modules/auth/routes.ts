import { FastifyInstance } from "fastify";
import { UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { ALL_MENU_PERMISSIONS, ALL_UI_PERMISSIONS } from "../../lib/permissions";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const bootstrapSchema = z.object({
  name: z.string().min(3),
  email: z.string().email(),
  password: z.string().min(6),
});

export async function authRoutes(app: FastifyInstance) {
  app.post("/login", async (request) => {
    const body = loginSchema.parse(request.body);

    const user = await prisma.user.findUnique({
      where: { email: body.email },
    });

    if (!user || !user.active) {
      throw app.httpErrors.unauthorized("Credenciais invalidas.");
    }

    const passwordOk = await bcrypt.compare(body.password, user.passwordHash);
    if (!passwordOk) {
      throw app.httpErrors.unauthorized("Credenciais invalidas.");
    }

    const token = await app.jwt.sign({
      sub: user.id,
      role: user.role,
      email: user.email,
    });

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        menuPermissions: user.menuPermissions,
        uiPermissions: user.uiPermissions,
      },
    };
  });

  app.post("/bootstrap-master", async (request, reply) => {
    const hasMaster = await prisma.user.findFirst({
      where: { role: UserRole.MASTER },
    });

    if (hasMaster) {
      return reply.code(409).send({
        message: "Ja existe usuario master. Endpoint desativado para novas criacoes.",
      });
    }

    const body = bootstrapSchema.parse(request.body);
    const passwordHash = await bcrypt.hash(body.password, 10);

    const user = await prisma.user.create({
      data: {
        name: body.name,
        email: body.email,
        passwordHash,
        role: UserRole.MASTER,
        menuPermissions: ALL_MENU_PERMISSIONS,
        uiPermissions: ALL_UI_PERMISSIONS,
      },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });

    return reply.code(201).send(user);
  });
}
