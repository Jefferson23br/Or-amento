import type { FormEvent } from "react";
import type { UserInfo } from "../types";

type Props = {
  users: UserInfo[];
  currentUserRole?: string;
  newUserName: string;
  newUserEmail: string;
  newUserPassword: string;
  newUserRole: UserInfo["role"];
  onNameChange: (v: string) => void;
  onEmailChange: (v: string) => void;
  onPasswordChange: (v: string) => void;
  onRoleChange: (v: UserInfo["role"]) => void;
  onCreateUser: (e: FormEvent) => Promise<void>;
  onUpdateRole: (id: string, role: UserInfo["role"]) => Promise<void>;
  onToggleActive: (id: string, active: boolean) => Promise<void>;
  onResetPassword: (id: string) => Promise<void>;
};

export function UsersPage(props: Props) {
  if (props.currentUserRole !== "MASTER") {
    return (
      <section className="card">
        <h2>Usuarios</h2>
        <p>Somente Master pode cadastrar usuarios e liberar perfil.</p>
      </section>
    );
  }

  return (
    <>
      <section className="card">
        <h2>Novo usuario</h2>
        <form className="grid" onSubmit={props.onCreateUser}>
          <label>
            Nome
            <input value={props.newUserName} onChange={(e) => props.onNameChange(e.target.value)} required />
          </label>
          <label>
            E-mail
            <input value={props.newUserEmail} onChange={(e) => props.onEmailChange(e.target.value)} type="email" required />
          </label>
          <label>
            Senha
            <input value={props.newUserPassword} onChange={(e) => props.onPasswordChange(e.target.value)} type="password" required />
          </label>
          <label>
            Perfil
            <select value={props.newUserRole} onChange={(e) => props.onRoleChange(e.target.value as UserInfo["role"])}>
              <option value="MASTER">MASTER</option>
              <option value="GESTOR">GESTOR</option>
              <option value="REPRESENTANTE">REPRESENTANTE</option>
            </select>
          </label>
          <button type="submit">Cadastrar usuario</button>
        </form>
      </section>
      <section className="card">
        <h2>Usuarios ({props.users.length})</h2>
        <ul className="list">
          {props.users.map((user) => (
            <li key={user.id}>
              <div>
                <strong>{user.name}</strong>
                <span>{user.email}</span>
              </div>
              <div className="row">
                <select
                  value={user.role}
                  onChange={(e) => void props.onUpdateRole(user.id, e.target.value as UserInfo["role"])}
                >
                  <option value="MASTER">MASTER</option>
                  <option value="GESTOR">GESTOR</option>
                  <option value="REPRESENTANTE">REPRESENTANTE</option>
                </select>
                <button className={user.active ? "danger" : "ghost"} onClick={() => void props.onToggleActive(user.id, !user.active)} type="button">
                  {user.active ? "Desativar" : "Ativar"}
                </button>
                <button className="ghost" onClick={() => void props.onResetPassword(user.id)} type="button">
                  Alterar senha
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
