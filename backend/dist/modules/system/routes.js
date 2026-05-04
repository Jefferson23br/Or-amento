"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.systemRoutes = systemRoutes;
const prisma_1 = require("../../lib/prisma");
async function systemRoutes(app) {
    app.get("/health", async () => {
        const now = new Date().toISOString();
        return { status: "ok", service: "orcamento-backend", now };
    });
    app.get("/me", {
        preHandler: [app.authenticate],
    }, async (request) => {
        const user = await prisma_1.prisma.user.findUnique({
            where: { id: request.authUser.sub },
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
    });
}
