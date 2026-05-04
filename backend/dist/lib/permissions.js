"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ALL_UI_PERMISSIONS = exports.ALL_MENU_PERMISSIONS = void 0;
exports.defaultPermissionsByRole = defaultPermissionsByRole;
exports.defaultUiPermissionsByRole = defaultUiPermissionsByRole;
exports.hasMenuPermission = hasMenuPermission;
exports.hasUiPermission = hasUiPermission;
const client_1 = require("@prisma/client");
exports.ALL_MENU_PERMISSIONS = [
    client_1.MenuPermission.DASHBOARD,
    client_1.MenuPermission.ORCAMENTOS,
    client_1.MenuPermission.USUARIOS,
    client_1.MenuPermission.PERMISSOES,
    client_1.MenuPermission.PERFIL,
];
exports.ALL_UI_PERMISSIONS = [
    client_1.UiPermission.DASHBOARD_VIEW,
    client_1.UiPermission.ORCAMENTOS_FILTER_CREATED_AT,
    client_1.UiPermission.ORCAMENTOS_FILTER_SELLER,
    client_1.UiPermission.ORCAMENTOS_FILTER_CLIENT,
    client_1.UiPermission.ORCAMENTOS_FILTER_DELIVERY_DEADLINE,
    client_1.UiPermission.ORCAMENTOS_FILTER_STATUS,
    client_1.UiPermission.ORCAMENTOS_LIST_VIEW,
    client_1.UiPermission.ORCAMENTOS_ACTION_EDIT,
    client_1.UiPermission.ORCAMENTOS_ACTION_SEND_ANALYSIS,
    client_1.UiPermission.ORCAMENTOS_ACTION_CHANGE_STATUS,
    client_1.UiPermission.ORCAMENTOS_ACTION_DELETE,
];
function defaultPermissionsByRole(role) {
    if (role === client_1.UserRole.MASTER)
        return exports.ALL_MENU_PERMISSIONS;
    return [client_1.MenuPermission.DASHBOARD, client_1.MenuPermission.ORCAMENTOS, client_1.MenuPermission.PERFIL];
}
function defaultUiPermissionsByRole(role) {
    if (role === client_1.UserRole.MASTER)
        return exports.ALL_UI_PERMISSIONS;
    if (role === client_1.UserRole.GESTOR) {
        return [
            client_1.UiPermission.DASHBOARD_VIEW,
            client_1.UiPermission.ORCAMENTOS_FILTER_CREATED_AT,
            client_1.UiPermission.ORCAMENTOS_FILTER_SELLER,
            client_1.UiPermission.ORCAMENTOS_FILTER_CLIENT,
            client_1.UiPermission.ORCAMENTOS_FILTER_DELIVERY_DEADLINE,
            client_1.UiPermission.ORCAMENTOS_FILTER_STATUS,
            client_1.UiPermission.ORCAMENTOS_LIST_VIEW,
            client_1.UiPermission.ORCAMENTOS_ACTION_EDIT,
            client_1.UiPermission.ORCAMENTOS_ACTION_SEND_ANALYSIS,
            client_1.UiPermission.ORCAMENTOS_ACTION_CHANGE_STATUS,
            client_1.UiPermission.ORCAMENTOS_ACTION_DELETE,
        ];
    }
    return [
        client_1.UiPermission.DASHBOARD_VIEW,
        client_1.UiPermission.ORCAMENTOS_FILTER_CREATED_AT,
        client_1.UiPermission.ORCAMENTOS_FILTER_CLIENT,
        client_1.UiPermission.ORCAMENTOS_FILTER_DELIVERY_DEADLINE,
        client_1.UiPermission.ORCAMENTOS_FILTER_STATUS,
        client_1.UiPermission.ORCAMENTOS_LIST_VIEW,
        client_1.UiPermission.ORCAMENTOS_ACTION_EDIT,
        client_1.UiPermission.ORCAMENTOS_ACTION_SEND_ANALYSIS,
    ];
}
function hasMenuPermission(role, userPermissions, required) {
    if (role === client_1.UserRole.MASTER)
        return true;
    return (userPermissions ?? []).includes(required);
}
function hasUiPermission(role, userPermissions, required) {
    if (role === client_1.UserRole.MASTER)
        return true;
    return (userPermissions ?? []).includes(required);
}
