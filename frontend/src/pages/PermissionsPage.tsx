import type { MenuPermission, UiPermission, UserInfo } from "../types";
import { MENU_PERMISSION_OPTIONS, UI_PERMISSION_OPTIONS } from "../types";

type Props = {
  users: UserInfo[];
  currentUserRole?: string;
  onUpdatePermissions: (userId: string, menuPermissions: MenuPermission[]) => Promise<void>;
  onUpdateUiPermissions: (userId: string, uiPermissions: UiPermission[]) => Promise<void>;
};

export function PermissionsPage({
  users,
  currentUserRole,
  onUpdatePermissions,
  onUpdateUiPermissions,
}: Props) {
  if (currentUserRole !== "MASTER") {
    return (
      <section className="card">
        <h2>Permissoes</h2>
        <p>Somente Master pode configurar permissoes por usuario.</p>
      </section>
    );
  }

  return (
    <section className="card permissions-page">
      <header className="permissions-page__header">
        <div>
          <p className="card__eyebrow">Administracao</p>
          <h2>Painel de permissoes</h2>
          <p className="text-muted">
            Defina o que cada usuario pode ver no menu e dentro das telas.
          </p>
        </div>
        <div className="permissions-page__badge">{users.length} usuario(s)</div>
      </header>

      <div className="permissions-user-list">
        {users.map((user) => {
          const isMaster = user.role === "MASTER";
          const current = user.menuPermissions ?? [];
          const currentUi = user.uiPermissions ?? [];
          return (
            <article key={user.id} className="permissions-user-card">
              <div className="permissions-user-card__head">
                <div>
                  <h3>{user.name}</h3>
                  <p>{user.email}</p>
                </div>
                <span className="permissions-user-card__role">{user.role}</span>
              </div>

              {isMaster ? (
                <p className="permissions-user-card__master-note">
                  Usuario Master possui acesso total e nao pode ser restringido.
                </p>
              ) : null}

              <section className="permissions-group">
                <h4>Permissoes de menu</h4>
                <div className="permissions-check-grid">
                  {MENU_PERMISSION_OPTIONS.map((opt) => {
                    const checked = isMaster ? true : current.includes(opt.key);
                    return (
                      <label key={opt.key} className="permission-check">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isMaster}
                          onChange={(e) => {
                            if (isMaster) return;
                            const next = e.target.checked
                              ? Array.from(new Set([...current, opt.key]))
                              : current.filter((p) => p !== opt.key);
                            void onUpdatePermissions(user.id, next);
                          }}
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </section>

              <section className="permissions-group">
                <h4>Permissoes de interface (telas e campos)</h4>
                <div className="permissions-check-grid">
                  {UI_PERMISSION_OPTIONS.map((opt) => {
                    const checked = isMaster ? true : currentUi.includes(opt.key);
                    return (
                      <label key={opt.key} className="permission-check">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isMaster}
                          onChange={(e) => {
                            if (isMaster) return;
                            const next = e.target.checked
                              ? Array.from(new Set([...currentUi, opt.key]))
                              : currentUi.filter((p) => p !== opt.key);
                            void onUpdateUiPermissions(user.id, next);
                          }}
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </section>
            </article>
          );
        })}
      </div>
    </section>
  );
}
