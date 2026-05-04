import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { API_URL, authHeaders } from "../lib/api";
import type { Client, Quote, UserInfo } from "../types";
import { statusLabelPt } from "../types";

type Props = {
  token: string;
  user: UserInfo | null;
  canReadOrcamentos: boolean;
};

const STATUS_ORDER = ["INICIADO", "PARADO", "ENVIADO_ANALISE", "RECUSADO", "APROVADO"] as const;

function formatDateTimeShort(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function countByClient(quotes: Quote[], clientId: string): number {
  return quotes.filter((q) => q.clientId === clientId).length;
}

function lastQuoteForClient(quotes: Quote[], clientId: string): Quote | null {
  const list = quotes.filter((q) => q.clientId === clientId && q.createdAt);
  if (!list.length) return null;
  return [...list].sort((a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime())[0] ?? null;
}

function statusTone(status: string): string {
  switch (status) {
    case "APROVADO":
      return "dash-tile--green";
    case "ENVIADO_ANALISE":
      return "dash-tile--amber";
    case "RECUSADO":
      return "dash-tile--red";
    case "PARADO":
      return "dash-tile--yellow";
    default:
      return "dash-tile--slate";
  }
}

export function DashboardPage({ token, user, canReadOrcamentos }: Props) {
  const [clients, setClients] = useState<Client[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !canReadOrcamentos) {
      setClients([]);
      setQuotes([]);
      setLoading(false);
      return;
    }
    const ac = new AbortController();
    const headers = authHeaders(token);

    (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const [cRes, qRes] = await Promise.all([
          fetch(`${API_URL}/clients`, { headers, signal: ac.signal, cache: "no-store" }),
          fetch(`${API_URL}/quotes`, { headers, signal: ac.signal, cache: "no-store" }),
        ]);
        if (!cRes.ok || !qRes.ok) {
          if (!ac.signal.aborted) setLoadError("Nao foi possivel carregar o painel.");
          return;
        }
        const cJson = (await cRes.json()) as Client[];
        const qJson = (await qRes.json()) as Quote[];
        if (!ac.signal.aborted) {
          setClients(cJson);
          setQuotes(qJson);
        }
      } catch {
        if (!ac.signal.aborted) setLoadError("Erro de rede ao carregar o painel.");
      } finally {
        if (!ac.signal.aborted) setLoading(false);
      }
    })();

    return () => ac.abort();
  }, [token, canReadOrcamentos]);

  const role = user?.role;
  const isGestorOuMaster = role === "GESTOR" || role === "MASTER";
  const isRepresentante = role === "REPRESENTANTE";

  const byStatus = useMemo(() => {
    const m: Record<string, number> = {};
    for (const q of quotes) {
      m[q.status] = (m[q.status] ?? 0) + 1;
    }
    return m;
  }, [quotes]);

  const totalQuotes = quotes.length;
  const analiseCount = byStatus["ENVIADO_ANALISE"] ?? 0;
  const aprovadosCount = byStatus["APROVADO"] ?? 0;
  const reprovadosCount = byStatus["RECUSADO"] ?? 0;

  const barSegments = useMemo(() => {
    if (!totalQuotes) return [];
    return STATUS_ORDER.map((st) => {
      const n = byStatus[st] ?? 0;
      if (n === 0) return null;
      return { status: st, n, pct: (n / totalQuotes) * 100 };
    }).filter(Boolean) as { status: string; n: number; pct: number }[];
  }, [byStatus, totalQuotes]);

  const clientRows = useMemo(() => {
    return [...clients]
      .map((c) => {
        const last = lastQuoteForClient(quotes, c.id);
        return {
          client: c,
          lastAt: last?.createdAt ?? null,
          lastNumber: last?.quoteNumber ?? null,
          count: countByClient(quotes, c.id),
        };
      })
      .sort((a, b) => {
        const ta = a.lastAt ? new Date(a.lastAt).getTime() : 0;
        const tb = b.lastAt ? new Date(b.lastAt).getTime() : 0;
        return tb - ta;
      });
  }, [clients, quotes]);

  if (!user) {
    return (
      <div className="dash-page">
        <p className="text-muted">A carregar perfil…</p>
      </div>
    );
  }

  return (
    <div className="dash-page">
      <header className="dash-header">
        <div>
          <p className="dash-eyebrow">Painel</p>
          <h1 className="dash-title">Olá, {user.name}</h1>
          <p className="dash-subtitle">
            {isGestorOuMaster
              ? "Visão geral da operação — orçamentos e fila de análise."
              : "Resumo dos seus orçamentos."}
          </p>
        </div>
        {canReadOrcamentos ? (
          <div className="dash-header-actions">
            <Link to="/orcamentos" className="dash-link-cta">
              Orçamentos →
            </Link>
          </div>
        ) : null}
      </header>

      {!canReadOrcamentos ? (
        <div className="dash-card dash-card--soft dash-alert">
          Este usuario possui acesso ao Dashboard, mas nao possui permissao para ler dados de orcamentos.
        </div>
      ) : null}

      {loadError ? (
        <div className="dash-card dash-card--soft dash-alert">{loadError}</div>
      ) : null}

      {loading ? (
        <div className="dash-card dash-card--soft">
          <p className="text-muted">A carregar indicadores…</p>
        </div>
      ) : (
        <>
          {isGestorOuMaster ? (
            <>
              <section className="dash-kpi-grid">
                <article className="dash-kpi dash-kpi--wide">
                  <p className="dash-kpi__label">Orçamentos em análise</p>
                  <p className="dash-kpi__value dash-kpi__value--hero">{analiseCount}</p>
                  <p className="dash-kpi__hint">Aguardam decisão de aprovação ou reprovação.</p>
                </article>
                <article className="dash-kpi">
                  <p className="dash-kpi__label">Clientes ativos</p>
                  <p className="dash-kpi__value">{clients.length}</p>
                </article>
                <article className="dash-kpi">
                  <p className="dash-kpi__label">Orçamentos totais</p>
                  <p className="dash-kpi__value">{totalQuotes}</p>
                </article>
                <article className="dash-kpi">
                  <p className="dash-kpi__label">Aprovados</p>
                  <p className="dash-kpi__value">{aprovadosCount}</p>
                </article>
                <article className="dash-kpi">
                  <p className="dash-kpi__label">Reprovados</p>
                  <p className="dash-kpi__value">{reprovadosCount}</p>
                </article>
              </section>

              <section className="dash-card">
                <h2 className="dash-section-title">Distribuição por status</h2>
                {totalQuotes === 0 ? (
                  <p className="text-muted">Ainda não há orçamentos registados.</p>
                ) : (
                  <>
                    <div className="dash-bar" aria-hidden>
                      {barSegments.map((seg) => (
                        <div
                          key={seg.status}
                          className={`dash-bar__seg dash-bar__seg--${seg.status.toLowerCase()}`}
                          style={{ width: `${seg.pct}%` }}
                          title={`${statusLabelPt(seg.status)}: ${seg.n}`}
                        />
                      ))}
                    </div>
                    <ul className="dash-legend">
                      {STATUS_ORDER.map((st) => {
                        const n = byStatus[st] ?? 0;
                        return (
                          <li key={st}>
                            <span className={`dash-dot dash-dot--${st.toLowerCase()}`} />
                            <span>{statusLabelPt(st)}</span>
                            <strong>{n}</strong>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </section>

              <section className="dash-card">
                <h2 className="dash-section-title">Resumo numérico</h2>
                <div className="dash-tiles">
                  {STATUS_ORDER.map((st) => (
                    <div key={st} className={`dash-tile ${statusTone(st)}`}>
                      <span className="dash-tile__n">{byStatus[st] ?? 0}</span>
                      <span className="dash-tile__l">{statusLabelPt(st)}</span>
                    </div>
                  ))}
                </div>
              </section>
            </>
          ) : null}

          {isRepresentante ? (
            <>
              <section className="dash-kpi-grid dash-kpi-grid--rep">
                <article className="dash-kpi">
                  <p className="dash-kpi__label">Meus clientes</p>
                  <p className="dash-kpi__value">{clients.length}</p>
                </article>
                <article className="dash-kpi">
                  <p className="dash-kpi__label">Meus orçamentos</p>
                  <p className="dash-kpi__value">{totalQuotes}</p>
                </article>
                <article className="dash-kpi">
                  <p className="dash-kpi__label">Em análise</p>
                  <p className="dash-kpi__value">{analiseCount}</p>
                </article>
                <article className="dash-kpi">
                  <p className="dash-kpi__label">Reprovados</p>
                  <p className="dash-kpi__value">{reprovadosCount}</p>
                </article>
              </section>

              <section className="dash-card">
                <h2 className="dash-section-title">Orçamentos por estado</h2>
                <div className="dash-tiles dash-tiles--compact">
                  {STATUS_ORDER.map((st) => (
                    <div key={st} className={`dash-tile ${statusTone(st)}`}>
                      <span className="dash-tile__n">{byStatus[st] ?? 0}</span>
                      <span className="dash-tile__l">{statusLabelPt(st)}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="dash-card">
                <h2 className="dash-section-title">Clientes e última movimentação</h2>
                {clients.length === 0 ? (
                  <p className="text-muted">Sem clientes registados. Crie clientes na área Clientes.</p>
                ) : (
                  <div className="dash-table-wrap">
                    <table className="dash-table">
                      <thead>
                        <tr>
                          <th>Cliente</th>
                          <th>Último orçamento</th>
                          <th>Data</th>
                          <th className="dash-table__num">Qtd. orç.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clientRows.map(({ client: c, lastAt, lastNumber, count }) => (
                          <tr key={c.id}>
                            <td>
                              <strong>{c.name}</strong>
                              {c.email ? <span className="dash-table__sub">{c.email}</span> : null}
                            </td>
                            <td>{lastNumber ?? "—"}</td>
                            <td>{lastAt ? formatDateTimeShort(lastAt) : "—"}</td>
                            <td className="dash-table__num">{count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          ) : null}

          {!isGestorOuMaster && !isRepresentante ? (
            <section className="dash-card dash-card--soft">
              <p className="text-muted">Perfil sem painel específico. Consulte Orçamentos e Clientes.</p>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
