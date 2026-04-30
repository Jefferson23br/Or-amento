import type { Client, Quote } from "../types";

type Props = {
  clients: Client[];
  quotes: Quote[];
};

export function DashboardPage({ clients, quotes }: Props) {
  const byStatus = quotes.reduce<Record<string, number>>((acc, item) => {
    acc[item.status] = (acc[item.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <section className="card">
      <h2>Dashboard</h2>
      <div className="stats">
        <div className="stat">
          <span>Clientes</span>
          <strong>{clients.length}</strong>
        </div>
        <div className="stat">
          <span>Orcamentos</span>
          <strong>{quotes.length}</strong>
        </div>
      </div>
      <h3>Status</h3>
      <ul className="list">
        {Object.entries(byStatus).map(([status, total]) => (
          <li key={status}>
            <strong>{status}</strong>
            <span>{total}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
