import { MenuPermission, UiPermission, UserRole } from "@prisma/client";

export const ALL_MENU_PERMISSIONS: MenuPermission[] = [
  MenuPermission.DASHBOARD,
  MenuPermission.ORCAMENTOS,
  MenuPermission.USUARIOS,
  MenuPermission.PERMISSOES,
  MenuPermission.PERFIL,
];

export const ALL_UI_PERMISSIONS: UiPermission[] = [
  UiPermission.DASHBOARD_VIEW,
  UiPermission.ORCAMENTOS_FILTER_CREATED_AT,
  UiPermission.ORCAMENTOS_FILTER_SELLER,
  UiPermission.ORCAMENTOS_FILTER_CLIENT,
  UiPermission.ORCAMENTOS_FILTER_DELIVERY_DEADLINE,
  UiPermission.ORCAMENTOS_FILTER_STATUS,
  UiPermission.ORCAMENTOS_LIST_VIEW,
  UiPermission.ORCAMENTOS_ACTION_EDIT,
  UiPermission.ORCAMENTOS_ACTION_SEND_ANALYSIS,
  UiPermission.ORCAMENTOS_ACTION_CHANGE_STATUS,
  UiPermission.ORCAMENTOS_ACTION_DELETE,
];

export function defaultPermissionsByRole(role: UserRole): MenuPermission[] {
  if (role === UserRole.MASTER) return ALL_MENU_PERMISSIONS;
  return [MenuPermission.DASHBOARD, MenuPermission.ORCAMENTOS, MenuPermission.PERFIL];
}

export function defaultUiPermissionsByRole(role: UserRole): UiPermission[] {
  if (role === UserRole.MASTER) return ALL_UI_PERMISSIONS;
  if (role === UserRole.GESTOR) {
    return [
      UiPermission.DASHBOARD_VIEW,
      UiPermission.ORCAMENTOS_FILTER_CREATED_AT,
      UiPermission.ORCAMENTOS_FILTER_SELLER,
      UiPermission.ORCAMENTOS_FILTER_CLIENT,
      UiPermission.ORCAMENTOS_FILTER_DELIVERY_DEADLINE,
      UiPermission.ORCAMENTOS_FILTER_STATUS,
      UiPermission.ORCAMENTOS_LIST_VIEW,
      UiPermission.ORCAMENTOS_ACTION_EDIT,
      UiPermission.ORCAMENTOS_ACTION_SEND_ANALYSIS,
      UiPermission.ORCAMENTOS_ACTION_CHANGE_STATUS,
      UiPermission.ORCAMENTOS_ACTION_DELETE,
    ];
  }

  return [
    UiPermission.DASHBOARD_VIEW,
    UiPermission.ORCAMENTOS_FILTER_CREATED_AT,
    UiPermission.ORCAMENTOS_FILTER_CLIENT,
    UiPermission.ORCAMENTOS_FILTER_DELIVERY_DEADLINE,
    UiPermission.ORCAMENTOS_FILTER_STATUS,
    UiPermission.ORCAMENTOS_LIST_VIEW,
    UiPermission.ORCAMENTOS_ACTION_EDIT,
    UiPermission.ORCAMENTOS_ACTION_SEND_ANALYSIS,
  ];
}

export function hasMenuPermission(
  role: UserRole,
  userPermissions: MenuPermission[] | null | undefined,
  required: MenuPermission,
): boolean {
  if (role === UserRole.MASTER) return true;
  return (userPermissions ?? []).includes(required);
}

export function hasUiPermission(
  role: UserRole,
  userPermissions: UiPermission[] | null | undefined,
  required: UiPermission,
): boolean {
  if (role === UserRole.MASTER) return true;
  return (userPermissions ?? []).includes(required);
}
