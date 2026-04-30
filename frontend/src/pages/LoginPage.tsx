import type { FormEvent } from "react";

type Props = {
  email: string;
  password: string;
  onEmailChange: (v: string) => void;
  onPasswordChange: (v: string) => void;
  onSubmit: (e: FormEvent) => Promise<void>;
};

export function LoginPage(props: Props) {
  return (
    <main className="container">
      <section className="card">
        <h2>Login</h2>
        <form className="grid" onSubmit={props.onSubmit}>
          <label>
            E-mail
            <input
              value={props.email}
              onChange={(e) => props.onEmailChange(e.target.value)}
              required
              type="email"
            />
          </label>
          <label>
            Senha
            <input
              value={props.password}
              onChange={(e) => props.onPasswordChange(e.target.value)}
              required
              type="password"
            />
          </label>
          <button type="submit">Entrar</button>
        </form>
      </section>
    </main>
  );
}
