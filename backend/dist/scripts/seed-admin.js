"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const client_1 = require("@prisma/client");
const prisma_1 = require("../lib/prisma");
const permissions_1 = require("../lib/permissions");
async function run() {
    const email = process.env.SEED_MASTER_EMAIL;
    const password = process.env.SEED_MASTER_PASSWORD;
    const name = process.env.SEED_MASTER_NAME ?? "Master";
    if (!email || !password) {
        throw new Error("Defina SEED_MASTER_EMAIL e SEED_MASTER_PASSWORD para executar o seed.");
    }
    const existing = await prisma_1.prisma.user.findUnique({ where: { email } });
    if (existing) {
        console.log("Usuario master ja existe para este e-mail.");
        return;
    }
    const passwordHash = await bcryptjs_1.default.hash(password, 10);
    await prisma_1.prisma.user.create({
        data: {
            name,
            email,
            passwordHash,
            role: client_1.UserRole.MASTER,
            active: true,
            menuPermissions: permissions_1.ALL_MENU_PERMISSIONS,
            uiPermissions: permissions_1.ALL_UI_PERMISSIONS,
        },
    });
    console.log("Usuario master criado com sucesso.");
}
run()
    .catch((error) => {
    console.error(error);
    process.exit(1);
})
    .finally(async () => {
    await prisma_1.prisma.$disconnect();
});
