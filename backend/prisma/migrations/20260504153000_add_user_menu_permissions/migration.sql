-- CreateEnum
CREATE TYPE "MenuPermission" AS ENUM ('DASHBOARD', 'ORCAMENTOS', 'USUARIOS', 'PERMISSOES', 'PERFIL');

-- AlterTable
ALTER TABLE "users"
ADD COLUMN "menu_permissions" "MenuPermission"[] DEFAULT ARRAY[]::"MenuPermission"[];
