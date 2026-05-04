"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.clientRoutes = clientRoutes;
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const prisma_1 = require("../../lib/prisma");
const createClientSchema = zod_1.z.object({
    name: zod_1.z.string().min(3),
    document: zod_1.z.string().optional(),
    email: zod_1.z.string().email().optional(),
    phone: zod_1.z.string().optional(),
    address: zod_1.z.string().optional(),
});
const updateClientSchema = createClientSchema.partial();
async function clientRoutes(app) {
    app.get("/", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request) => {
        const user = request.authUser;
        const search = zod_1.z
            .object({ search: zod_1.z.string().optional() })
            .parse(request.query);
        const where = user.role === client_1.UserRole.REPRESENTANTE
            ? {
                ownerUserId: user.sub,
                active: true,
                name: search.search ? { contains: search.search, mode: "insensitive" } : undefined,
            }
            : {
                active: true,
                name: search.search ? { contains: search.search, mode: "insensitive" } : undefined,
            };
        return prisma_1.prisma.client.findMany({
            where,
            orderBy: { createdAt: "desc" },
        });
    });
    app.post("/", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request, reply) => {
        const body = createClientSchema.parse(request.body);
        const user = request.authUser;
        const client = await prisma_1.prisma.client.create({
            data: {
                ...body,
                ownerUserId: user.sub,
            },
        });
        await prisma_1.prisma.systemLog.create({
            data: {
                eventType: "CLIENT_CREATED",
                entity: "client",
                entityId: client.id,
                description: `Cliente ${client.name} criado`,
                actorUserId: user.sub,
            },
        });
        return reply.code(201).send(client);
    });
    app.put("/:id", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const body = updateClientSchema.parse(request.body);
        const user = request.authUser;
        const current = await prisma_1.prisma.client.findUnique({ where: { id: params.id } });
        if (!current || !current.active) {
            throw app.httpErrors.notFound("Cliente nao encontrado.");
        }
        if (user.role === client_1.UserRole.REPRESENTANTE && current.ownerUserId !== user.sub) {
            throw app.httpErrors.forbidden("Sem permissao para editar este cliente.");
        }
        const updated = await prisma_1.prisma.client.update({
            where: { id: params.id },
            data: body,
        });
        await prisma_1.prisma.systemLog.create({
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
    });
    app.delete("/:id", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request, reply) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const user = request.authUser;
        const current = await prisma_1.prisma.client.findUnique({ where: { id: params.id } });
        if (!current || !current.active) {
            throw app.httpErrors.notFound("Cliente nao encontrado.");
        }
        if (user.role !== client_1.UserRole.GESTOR && user.role !== client_1.UserRole.MASTER) {
            throw app.httpErrors.forbidden("Apenas Gestor ou Master podem excluir clientes.");
        }
        const deleted = await prisma_1.prisma.client.update({
            where: { id: params.id },
            data: { active: false },
        });
        await prisma_1.prisma.systemLog.create({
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
    });
}
