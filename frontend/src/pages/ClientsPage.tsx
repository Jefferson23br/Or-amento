import type { FormEvent } from "react";
import type { Client } from "../types";

type Props = {
  clients: Client[];
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  clientSearch: string;
  editingClientId: string | null;
  editingName: string;
  editingEmail: string;
  editingPhone: string;
  setClientName: (v: string) => void;
  setClientEmail: (v: string) => void;
  setClientPhone: (v: string) => void;
  setClientSearch: (v: string) => void;
  setEditingName: (v: string) => void;
  setEditingEmail: (v: string) => void;
  setEditingPhone: (v: string) => void;
  createClient: (e: FormEvent) => Promise<void>;
  beginEdit: (client: Client) => void;
  cancelEdit: () => void;
  saveEdit: (e: FormEvent) => Promise<void>;
  deleteClient: (client: Client) => Promise<void>;
};

export function ClientsPage(props: Props) {
  return (
    <>
      <section className="card">
        <h2>Filtro de clientes</h2>
        <label>
          Pesquisar por nome
          <input
            value={props.clientSearch}
            onChange={(e) => props.setClientSearch(e.target.value)}
            placeholder="Digite o nome do cliente"
          />
        </label>
      </section>
      <section className="card">
        <h2>Novo cliente</h2>
        <form className="grid" onSubmit={props.createClient}>
          <label>
            Nome
            <input value={props.clientName} onChange={(e) => props.setClientName(e.target.value)} required />
          </label>
          <label>
            E-mail
            <input value={props.clientEmail} onChange={(e) => props.setClientEmail(e.target.value)} type="email" />
          </label>
          <label>
            Telefone
            <input value={props.clientPhone} onChange={(e) => props.setClientPhone(e.target.value)} />
          </label>
          <button type="submit">Salvar cliente</button>
        </form>
      </section>
      <section className="card">
        <h2>Clientes ({props.clients.length})</h2>
        <ul className="list">
          {props.clients.map((client) => (
            <li key={client.id}>
              {props.editingClientId === client.id ? (
                <form className="row-wrap" onSubmit={props.saveEdit}>
                  <input value={props.editingName} onChange={(e) => props.setEditingName(e.target.value)} required />
                  <input value={props.editingEmail} onChange={(e) => props.setEditingEmail(e.target.value)} placeholder="email" />
                  <input value={props.editingPhone} onChange={(e) => props.setEditingPhone(e.target.value)} placeholder="telefone" />
                  <button type="submit">Salvar</button>
                  <button className="ghost" onClick={props.cancelEdit} type="button">
                    Cancelar
                  </button>
                </form>
              ) : (
                <>
                  <div>
                    <strong>{client.name}</strong>
                    <span>{client.email ?? "sem e-mail"}</span>
                  </div>
                  <div className="row">
                    <button onClick={() => props.beginEdit(client)} type="button">
                      Editar
                    </button>
                    <button className="danger" onClick={() => void props.deleteClient(client)} type="button">
                      Excluir
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
