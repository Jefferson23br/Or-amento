"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.userRoutes = userRoutes;
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const prisma_1 = require("../../lib/prisma");
const createUserSchema = zod_1.z.object({
    name: zod_1.z.string().min(3),
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(6),
    role: zod_1.z.nativeEnum(client_1.UserRole),
});
const updateRoleSchema = zod_1.z.object({
    role: zod_1.z.nativeEnum(client_1.UserRole),
});
const updateActiveSchema = zod_1.z.object({
    active: zod_1.z.boolean(),
});
async function userRoutes(app) {
    app.get("/", { preHandler: [app.authorizeRoles([client_1.UserRole.MASTER])] }, async () => {
        return prisma_1.prisma.user.findMany({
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
    });
    app.post("/", { preHandler: [app.authorizeRoles([client_1.UserRole.MASTER])] }, async (request, reply) => {
        const body = createUserSchema.parse(request.body);
        const actor = request.authUser;
        const exists = await prisma_1.prisma.user.findUnique({ where: { email: body.email } });
        if (exists) {
            throw app.httpErrors.conflict("E-mail ja cadastrado.");
        }
        const passwordHash = await bcryptjs_1.default.hash(body.password, 10);
        const user = await prisma_1.prisma.user.create({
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
        await prisma_1.prisma.systemLog.create({
            data: {
                eventType: "USER_CREATED",
                entity: "user",
                entityId: user.id,
                description: `Usuario ${user.email} criado com perfil ${user.role}`,
                actorUserId: actor.sub,
            },
        });
        return reply.code(201).send(user);
    });
    app.put("/:id/role", { preHandler: [app.authorizeRoles([client_1.UserRole.MASTER])] }, async (request) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const body = updateRoleSchema.parse(request.body);
        const actor = request.authUser;
        const current = await prisma_1.prisma.user.findUnique({ where: { id: params.id } });
        if (!current) {
            throw app.httpErrors.notFound("Usuario nao encontrado.");
        }
        const updated = await prisma_1.prisma.user.update({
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
        await prisma_1.prisma.systemLog.create({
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
    });
    app.put("/:id/active", { preHandler: [app.authorizeRoles([client_1.UserRole.MASTER])] }, async (request) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const body = updateActiveSchema.parse(request.body);
        const actor = request.authUser;
        const current = await prisma_1.prisma.user.findUnique({ where: { id: params.id } });
        if (!current) {
            throw app.httpErrors.notFound("Usuario nao encontrado.");
        }
        if (current.id === actor.sub && !body.active) {
            throw app.httpErrors.badRequest("Nao e permitido desativar o proprio usuario.");
        }
        const updated = await prisma_1.prisma.user.update({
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
        await prisma_1.prisma.systemLog.create({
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
    });
}
