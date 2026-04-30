import { NavLink, Outlet } from "react-router-dom";
import type { UserInfo } from "../types";

type Props = {
  user: UserInfo | null;
  onLogout: () => void;
};

export function AppLayout({ user, onLogout }: Props) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <h2>Orcamento</h2>
        <nav>
          <NavLink to="/dashboard">Dashboard</NavLink>
          <NavLink to="/clientes">Clientes</NavLink>
          <NavLink to="/orcamentos">Orcamentos</NavLink>
          <NavLink to="/usuarios">Usuarios</NavLink>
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
