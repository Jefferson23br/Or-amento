"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRoutes = authRoutes;
const client_1 = require("@prisma/client");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const zod_1 = require("zod");
const prisma_1 = require("../../lib/prisma");
const permissions_1 = require("../../lib/permissions");
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(6),
});
const bootstrapSchema = zod_1.z.object({
    name: zod_1.z.string().min(3),
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(6),
});
async function authRoutes(app) {
    app.post("/login", async (request) => {
        const body = loginSchema.parse(request.body);
        const user = await prisma_1.prisma.user.findUnique({
            where: { email: body.email },
        });
        if (!user || !user.active) {
            throw app.httpErrors.unauthorized("Credenciais invalidas.");
        }
        const passwordOk = await bcryptjs_1.default.compare(body.password, user.passwordHash);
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
        const hasMaster = await prisma_1.prisma.user.findFirst({
            where: { role: client_1.UserRole.MASTER },
        });
        if (hasMaster) {
            return reply.code(409).send({
                message: "Ja existe usuario master. Endpoint desativado para novas criacoes.",
            });
        }
        const body = bootstrapSchema.parse(request.body);
        const passwordHash = await bcryptjs_1.default.hash(body.password, 10);
        const user = await prisma_1.prisma.user.create({
            data: {
                name: body.name,
                email: body.email,
                passwordHash,
                role: client_1.UserRole.MASTER,
                menuPermissions: permissions_1.ALL_MENU_PERMISSIONS,
                uiPermissions: permissions_1.ALL_UI_PERMISSIONS,
            },
            select: { id: true, name: true, email: true, role: true, createdAt: true },
        });
        return reply.code(201).send(user);
    });
}
