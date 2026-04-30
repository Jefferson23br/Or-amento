import { UserRole } from "@prisma/client";

export type AuthUser = {
  sub: string;
  role: UserRole;
  email: string;
};
