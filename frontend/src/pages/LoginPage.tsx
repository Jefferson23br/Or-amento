import { useState, type FormEvent } from "react";

type Props = {
  email: string;
  password: string;
  onEmailChange: (v: string) => void;
  onPasswordChange: (v: string) => void;
  onSubmit: (e: FormEvent) => Promise<void>;
  /** Mensagem após tentativa de login (erro ou sucesso breve). */
  message?: string;
};

function messageTone(text: string): "error" | "success" | "neutral" {
  if (!text.trim()) return "neutral";
  if (/efetuado|sucesso/i.test(text)) return "success";
  if (/falha|erro|sessao|invalida|indisponivel|nao foi|conex/i.test(text)) return "error";
  return "neutral";
}

export function LoginPage(props: Props) {
  const [pending, setPending] = useState(false);
  const tone = messageTone(props.message ?? "");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    try {
      await props.onSubmit(e);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-page__glow" aria-hidden />
      <div className="auth-page__grid">
        <aside className="auth-aside">
          <div className="auth-aside__brand">
            <span className="auth-aside__logo" aria-hidden>
              ◆
            </span>
            <div>
              <p className="auth-aside__eyebrow">Auctus · Orçamento</p>
              <h1 className="auth-aside__title">Gestão comercial num só lugar</h1>
            </div>
          </div>
          <p className="auth-aside__lead">
            Orçamentos, anexos e fluxo de aprovação com perfis para equipa e gestão — rápido, organizado e
            auditável.
          </p>
          <ul className="auth-aside__bullets">
            <li>Fluxo de envio para análise e decisão</li>
            <li>Anexos PDF e imagens centralizados</li>
            <li>Dashboard e permissões por perfil</li>
          </ul>
        </aside>

        <div className="auth-panel">
          <div className="auth-card">
            <header className="auth-card__head">
              <h2 className="auth-card__title">Entrar na conta</h2>
              <p className="auth-card__subtitle">Use o e-mail e a senha fornecidos pela equipa.</p>
            </header>

            {props.message ? (
              <div
                className={`auth-alert auth-alert--${tone === "neutral" ? "info" : tone}`}
                role={tone === "error" ? "alert" : "status"}
              >
                {props.message}
              </div>
            ) : null}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              <label className="auth-field">
                <span className="auth-field__label">E-mail</span>
                <input
                  className="auth-field__input"
                  value={props.email}
                  onChange={(e) => props.onEmailChange(e.target.value)}
                  required
                  type="email"
                  autoComplete="email"
                  placeholder="nome@empresa.com"
                  disabled={pending}
                />
              </label>
              <label className="auth-field">
                <span className="auth-field__label">Senha</span>
                <input
                  className="auth-field__input"
                  value={props.password}
                  onChange={(e) => props.onPasswordChange(e.target.value)}
                  required
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  disabled={pending}
                />
              </label>
              <button className="auth-submit" type="submit" disabled={pending}>
                {pending ? "A entrar…" : "Entrar"}
              </button>
            </form>

            <p className="auth-card__foot">Ambiente seguro — em produção use sempre HTTPS.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
