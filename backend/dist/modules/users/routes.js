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
const permissions_1 = require("../../lib/permissions");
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
const updateUserPasswordSchema = zod_1.z.object({
    password: zod_1.z.string().min(6),
});
const updateUserPermissionsSchema = zod_1.z.object({
    menuPermissions: zod_1.z.array(zod_1.z.nativeEnum(client_1.MenuPermission)),
});
const updateUserUiPermissionsSchema = zod_1.z.object({
    uiPermissions: zod_1.z.array(zod_1.z.nativeEnum(client_1.UiPermission)),
});
const updateMyProfileSchema = zod_1.z
    .object({
    name: zod_1.z.string().min(3).optional(),
    email: zod_1.z.string().email().optional(),
    currentPassword: zod_1.z.string().min(6).optional(),
    newPassword: zod_1.z.string().min(6).optional(),
})
    .refine((data) => !data.newPassword || (!!data.currentPassword && data.currentPassword.length >= 6), {
    message: "Informe a senha atual para definir uma nova senha.",
    path: ["currentPassword"],
});
async function userRoutes(app) {
    app.get("/sellers", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.ORCAMENTOS)] }, async (request) => {
        const actor = request.authUser;
        if (actor.role === client_1.UserRole.REPRESENTANTE) {
            const me = await prisma_1.prisma.user.findUnique({
                where: { id: actor.sub },
                select: { id: true, name: true, email: true },
            });
            return me ? [me] : [];
        }
        return prisma_1.prisma.user.findMany({
            where: { active: true, role: client_1.UserRole.REPRESENTANTE },
            orderBy: { name: "asc" },
            select: { id: true, name: true, email: true },
        });
    });
    app.put("/me", { preHandler: [app.authorizeMenuPermission(client_1.MenuPermission.PERFIL)] }, async (request) => {
        const body = updateMyProfileSchema.parse(request.body);
        const actor = request.authUser;
        const current = await prisma_1.prisma.user.findUnique({ where: { id: actor.sub } });
        if (!current) {
            throw app.httpErrors.notFound("Usuario nao encontrado.");
        }
        if (body.email && body.email !== current.email) {
            const emailExists = await prisma_1.prisma.user.findUnique({ where: { email: body.email } });
            if (emailExists) {
                throw app.httpErrors.conflict("E-mail ja cadastrado.");
            }
        }
        if (body.newPassword) {
            const ok = body.currentPassword
                ? await bcryptjs_1.default.compare(body.currentPassword, current.passwordHash)
                : false;
            if (!ok) {
                throw app.httpErrors.badRequest("Senha atual invalida.");
            }
        }
        const updated = await prisma_1.prisma.user.update({
            where: { id: actor.sub },
            data: {
                ...(body.name ? { name: body.name } : {}),
                ...(body.email ? { email: body.email } : {}),
                ...(body.newPassword ? { passwordHash: await bcryptjs_1.default.hash(body.newPassword, 10) } : {}),
            },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                active: true,
                menuPermissions: true,
                uiPermissions: true,
                createdAt: true,
            },
        });
        await prisma_1.prisma.systemLog.create({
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
    app.get("/", { preHandler: [app.authorizeRoles([client_1.UserRole.MASTER]), app.authorizeMenuPermission(client_1.MenuPermission.USUARIOS)] }, async () => {
        return prisma_1.prisma.user.findMany({
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                active: true,
                menuPermissions: true,
                uiPermissions: true,
                createdAt: true,
            },
        });
    });
    app.post("/", { preHandler: [app.authorizeRoles([client_1.UserRole.MASTER]), app.authorizeMenuPermission(client_1.MenuPermission.USUARIOS)] }, async (request, reply) => {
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
                menuPermissions: (0, permissions_1.defaultPermissionsByRole)(body.role),
                uiPermissions: (0, permissions_1.defaultUiPermissionsByRole)(body.role),
            },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                active: true,
                menuPermissions: true,
                uiPermissions: true,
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
    app.put("/:id/role", { preHandler: [app.authorizeRoles([client_1.UserRole.MASTER]), app.authorizeMenuPermission(client_1.MenuPermission.USUARIOS)] }, async (request) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const body = updateRoleSchema.parse(request.body);
        const actor = request.authUser;
        const current = await prisma_1.prisma.user.findUnique({ where: { id: params.id } });
        if (!current) {
            throw app.httpErrors.notFound("Usuario nao encontrado.");
        }
        const updated = await prisma_1.prisma.user.update({
            where: { id: params.id },
            data: {
                role: body.role,
                menuPermissions: body.role === client_1.UserRole.MASTER ? permissions_1.ALL_MENU_PERMISSIONS : undefined,
                uiPermissions: body.role === client_1.UserRole.MASTER ? permissions_1.ALL_UI_PERMISSIONS : undefined,
            },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                active: true,
                menuPermissions: true,
                uiPermissions: true,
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
    app.put("/:id/active", { preHandler: [app.authorizeRoles([client_1.UserRole.MASTER]), app.authorizeMenuPermission(client_1.MenuPermission.USUARIOS)] }, async (request) => {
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
                menuPermissions: true,
                uiPermissions: true,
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
    app.put("/:id/permissions", { preHandler: [app.authorizeRoles([client_1.UserRole.MASTER]), app.authorizeMenuPermission(client_1.MenuPermission.PERMISSOES)] }, async (request) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const body = updateUserPermissionsSchema.parse(request.body);
        const actor = request.authUser;
        const current = await prisma_1.prisma.user.findUnique({ where: { id: params.id } });
        if (!current) {
            throw app.httpErrors.notFound("Usuario nao encontrado.");
        }
        if (current.role === client_1.UserRole.MASTER) {
            return prisma_1.prisma.user.findUniqueOrThrow({
                where: { id: current.id },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    role: true,
                    active: true,
                    menuPermissions: true,
                    uiPermissions: true,
                    createdAt: true,
                },
            });
        }
        const updated = await prisma_1.prisma.user.update({
            where: { id: params.id },
            data: { menuPermissions: body.menuPermissions },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                active: true,
                menuPermissions: true,
                uiPermissions: true,
                createdAt: true,
            },
        });
        await prisma_1.prisma.systemLog.create({
            data: {
                eventType: "USER_PERMISSIONS_UPDATED",
                entity: "user",
                entityId: updated.id,
                description: `Permissoes de menu de ${updated.email} atualizadas`,
                beforeData: { menuPermissions: current.menuPermissions },
                afterData: { menuPermissions: updated.menuPermissions },
                actorUserId: actor.sub,
            },
        });
        return updated;
    });
    app.put("/:id/ui-permissions", { preHandler: [app.authorizeRoles([client_1.UserRole.MASTER]), app.authorizeMenuPermission(client_1.MenuPermission.PERMISSOES)] }, async (request) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const body = updateUserUiPermissionsSchema.parse(request.body);
        const actor = request.authUser;
        const current = await prisma_1.prisma.user.findUnique({ where: { id: params.id } });
        if (!current) {
            throw app.httpErrors.notFound("Usuario nao encontrado.");
        }
        if (current.role === client_1.UserRole.MASTER) {
            return prisma_1.prisma.user.findUniqueOrThrow({
                where: { id: current.id },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    role: true,
                    active: true,
                    menuPermissions: true,
                    uiPermissions: true,
                    createdAt: true,
                },
            });
        }
        const updated = await prisma_1.prisma.user.update({
            where: { id: params.id },
            data: { uiPermissions: body.uiPermissions },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                active: true,
                menuPermissions: true,
                uiPermissions: true,
                createdAt: true,
            },
        });
        await prisma_1.prisma.systemLog.create({
            data: {
                eventType: "USER_UI_PERMISSIONS_UPDATED",
                entity: "user",
                entityId: updated.id,
                description: `Permissoes de interface de ${updated.email} atualizadas`,
                beforeData: { uiPermissions: current.uiPermissions },
                afterData: { uiPermissions: updated.uiPermissions },
                actorUserId: actor.sub,
            },
        });
        return updated;
    });
    app.put("/:id/password", { preHandler: [app.authorizeRoles([client_1.UserRole.MASTER]), app.authorizeMenuPermission(client_1.MenuPermission.USUARIOS)] }, async (request) => {
        const params = zod_1.z.object({ id: zod_1.z.string().uuid() }).parse(request.params);
        const body = updateUserPasswordSchema.parse(request.body);
        const actor = request.authUser;
        const current = await prisma_1.prisma.user.findUnique({ where: { id: params.id } });
        if (!current) {
            throw app.httpErrors.notFound("Usuario nao encontrado.");
        }
        const passwordHash = await bcryptjs_1.default.hash(body.password, 10);
        await prisma_1.prisma.user.update({
            where: { id: params.id },
            data: { passwordHash },
        });
        await prisma_1.prisma.systemLog.create({
            data: {
                eventType: "USER_PASSWORD_RESET",
                entity: "user",
                entityId: params.id,
                description: `Senha redefinida pelo Master para ${current.email}`,
                actorUserId: actor.sub,
            },
        });
        return { ok: true };
    });
}
