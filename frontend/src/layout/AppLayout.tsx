import { useMemo, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import type { UserInfo } from "../types";
import { hasMenuPermission } from "../lib/permissions";

type Props = {
  user: UserInfo | null;
  onLogout: () => void;
};

export function AppLayout({ user, onLogout }: Props) {
  const location = useLocation();
  const inOrcamentos = location.pathname.startsWith("/orcamentos");
  const [orcamentosExpanded, setOrcamentosExpanded] = useState(true);
  const showOrcamentosMenu = hasMenuPermission(user, "ORCAMENTOS");
  const expanded = useMemo(
    () => (inOrcamentos ? true : orcamentosExpanded),
    [inOrcamentos, orcamentosExpanded],
  );

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <h2>Orcamento</h2>
        <nav>
          {hasMenuPermission(user, "DASHBOARD") ? <NavLink to="/dashboard">Dashboard</NavLink> : null}
          {showOrcamentosMenu ? (
            <div className="sidebar-group">
              <button
                type="button"
                className={`sidebar-group__toggle${expanded ? " is-open" : ""}`}
                onClick={() => setOrcamentosExpanded((v) => !v)}
              >
                <span>Orcamentos</span>
                <span aria-hidden>{expanded ? "▾" : "▸"}</span>
              </button>
              {expanded ? (
                <div className="sidebar-submenu">
                  <NavLink to="/orcamentos/listar">Listar Orcamentos</NavLink>
                  <NavLink to="/orcamentos/criar">Criar Orcamento</NavLink>
                </div>
              ) : null}
            </div>
          ) : null}
          {hasMenuPermission(user, "PERFIL") ? <NavLink to="/perfil">Perfil</NavLink> : null}
          {hasMenuPermission(user, "USUARIOS") ? <NavLink to="/usuarios">Usuarios</NavLink> : null}
          {hasMenuPermission(user, "PERMISSOES") ? <NavLink to="/permissoes">Permissoes</NavLink> : null}
        </nav>
      </aside>
      <main className="content">
        <header className="topbar">
          <div>
            <strong>{user?.name}</strong>
            <span className="muted"> ({user?.role})</span>
          </div>
          <button className="ghost" onClick={onLogout} type="button">
            Sair
          </button>
        </header>
        <Outlet />
      </main>
    </div>
  );
}
