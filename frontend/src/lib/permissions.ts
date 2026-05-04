import type { MenuPermission, UiPermission, UserInfo } from "../types";

export function hasMenuPermission(user: UserInfo | null | undefined, permission: MenuPermission): boolean {
  if (!user) return false;
  if (user.role === "MASTER") return true;
  return (user.menuPermissions ?? []).includes(permission);
}

export function hasUiPermission(user: UserInfo | null | undefined, permission: UiPermission): boolean {
  if (!user) return false;
  if (user.role === "MASTER") return true;
  return (user.uiPermissions ?? []).includes(permission);
}
