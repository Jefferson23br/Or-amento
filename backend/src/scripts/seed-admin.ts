import bcrypt from "bcryptjs";
import { UserRole } from "@prisma/client";
import { prisma } from "../lib/prisma";

async function run() {
  const email = process.env.SEED_MASTER_EMAIL;
  const password = process.env.SEED_MASTER_PASSWORD;
  const name = process.env.SEED_MASTER_NAME ?? "Master";

  if (!email || !password) {
    throw new Error("Defina SEED_MASTER_EMAIL e SEED_MASTER_PASSWORD para executar o seed.");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log("Usuario master ja existe para este e-mail.");
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: UserRole.MASTER,
      active: true,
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
    await prisma.$disconnect();
  });
