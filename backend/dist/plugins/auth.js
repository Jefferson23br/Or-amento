"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authPlugin = void 0;
const fastify_plugin_1 = __importDefault(require("fastify-plugin"));
const prisma_1 = require("../lib/prisma");
const permissions_1 = require("../lib/permissions");
function extractBearerToken(request) {
    const authHeader = request.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
        return null;
    }
    return authHeader.replace("Bearer ", "");
}
exports.authPlugin = (0, fastify_plugin_1.default)(async (fastify) => {
    fastify.decorate("authenticate", async (request) => {
        const token = extractBearerToken(request);
        if (!token) {
            throw fastify.httpErrors.unauthorized("Token ausente.");
        }
        const decoded = await fastify.jwt.verify(token);
        request.authUser = decoded;
    });
    fastify.decorate("authorizeRoles", (allowedRoles) => async (request) => {
        await fastify.authenticate(request);
        if (!request.authUser || !allowedRoles.includes(request.authUser.role)) {
            throw fastify.httpErrors.forbidden("Sem permissao para essa operacao.");
        }
    });
    fastify.decorate("authorizeMenuPermission", (requiredPermission) => async (request) => {
        await fastify.authenticate(request);
        const authUser = request.authUser;
        const dbUser = await prisma_1.prisma.user.findUnique({
            where: { id: authUser.sub },
            select: { role: true, menuPermissions: true, active: true },
        });
        if (!dbUser || !dbUser.active) {
            throw fastify.httpErrors.unauthorized("Usuario inativo ou inexistente.");
        }
        if (!(0, permissions_1.hasMenuPermission)(dbUser.role, dbUser.menuPermissions, requiredPermission)) {
            throw fastify.httpErrors.forbidden("Sem permissao para acessar este menu.");
        }
    });
});
