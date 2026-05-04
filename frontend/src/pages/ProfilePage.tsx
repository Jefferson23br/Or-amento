import type { FormEvent } from "react";

type Props = {
  name: string;
  email: string;
  currentPassword: string;
  newPassword: string;
  onNameChange: (v: string) => void;
  onEmailChange: (v: string) => void;
  onCurrentPasswordChange: (v: string) => void;
  onNewPasswordChange: (v: string) => void;
  onSubmit: (e: FormEvent) => Promise<void>;
};

export function ProfilePage(props: Props) {
  return (
    <section className="card">
      <h2>Perfil</h2>
      <p className="text-muted">
        Atualize seu nome e e-mail. Para trocar senha, informe a senha atual.
      </p>
      <form className="grid" onSubmit={props.onSubmit}>
        <label>
          Nome
          <input value={props.name} onChange={(e) => props.onNameChange(e.target.value)} required />
        </label>
        <label>
          E-mail
          <input
            value={props.email}
            onChange={(e) => props.onEmailChange(e.target.value)}
            type="email"
            required
          />
        </label>
        <label>
          Senha atual
          <input
            value={props.currentPassword}
            onChange={(e) => props.onCurrentPasswordChange(e.target.value)}
            type="password"
            placeholder="Obrigatoria somente para trocar senha"
          />
        </label>
        <label>
          Nova senha
          <input
            value={props.newPassword}
            onChange={(e) => props.onNewPasswordChange(e.target.value)}
            type="password"
            placeholder="Minimo 6 caracteres"
          />
        </label>
        <button type="submit">Salvar perfil</button>
      </form>
    </section>
  );
}
