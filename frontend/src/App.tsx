import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { API_URL, TOKEN_KEY, authHeaders } from "./lib/api";
import { AppLayout } from "./layout/AppLayout";
import { ClientsPage } from "./pages/ClientsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { QuotesPage } from "./pages/QuotesPage";
import { UsersPage } from "./pages/UsersPage";
import type {
  AttachmentType,
  Client,
  Quote,
  QuoteAttachment,
  QuoteAttachmentDraft,
  UserInfo,
} from "./types";

function App() {
  const [email, setEmail] = useState("jeffersonlima@jeffersonlima.net.br");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState(localStorage.getItem(TOKEN_KEY) ?? "");
  const [user, setUser] = useState<UserInfo | null>(null);
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientSearch, setClientSearch] = useState("");
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [editingEmail, setEditingEmail] = useState("");
  const [editingPhone, setEditingPhone] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRole, setNewUserRole] = useState<UserInfo["role"]>("REPRESENTANTE");
  const [quoteNumber, setQuoteNumber] = useState("");
  const [quoteClientId, setQuoteClientId] = useState("");
  const [quoteDeliveryLocation, setQuoteDeliveryLocation] = useState("");
  const [quotePaymentMethod, setQuotePaymentMethod] = useState("");
  const [quoteOrderNotes, setQuoteOrderNotes] = useState("");
  const [quoteDeliveryDeadline, setQuoteDeliveryDeadline] = useState("");
  const [editingQuoteId, setEditingQuoteId] = useState<string | null>(null);
  const [editingQuoteNumber, setEditingQuoteNumber] = useState("");
  const [editingQuoteDeliveryLocation, setEditingQuoteDeliveryLocation] = useState("");
  const [editingQuotePaymentMethod, setEditingQuotePaymentMethod] = useState("");
  const [editingQuoteOrderNotes, setEditingQuoteOrderNotes] = useState("");
  const [editingQuoteDeliveryDeadline, setEditingQuoteDeliveryDeadline] = useState("");
  const [showCreateQuotePanel, setShowCreateQuotePanel] = useState(false);
  const [filterCreatedFrom, setFilterCreatedFrom] = useState("");
  const [filterCreatedTo, setFilterCreatedTo] = useState("");
  const [filterSeller, setFilterSeller] = useState("");
  const [filterClientId, setFilterClientId] = useState("");
  const [filterDeliveryFrom, setFilterDeliveryFrom] = useState("");
  const [filterDeliveryTo, setFilterDeliveryTo] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [attachmentQuoteId, setAttachmentQuoteId] = useState("");
  const [attachmentType, setAttachmentType] = useState<AttachmentType>("ARTE_ORCAMENTO");
  const [attachmentFileName, setAttachmentFileName] = useState("");
  const [attachmentMimeType, setAttachmentMimeType] = useState("application/pdf");
  const [attachmentSizeBytes, setAttachmentSizeBytes] = useState("1024");
  const [attachmentStoragePath, setAttachmentStoragePath] = useState("");
  const [createBudgetFileName, setCreateBudgetFileName] = useState("");
  const [createBudgetPath, setCreateBudgetPath] = useState("");
  const [createArteFileName, setCreateArteFileName] = useState("");
  const [createArtePath, setCreateArtePath] = useState("");
  const [createProofFileName, setCreateProofFileName] = useState("");
  const [createProofPath, setCreateProofPath] = useState("");
  const [createGeneralFileName, setCreateGeneralFileName] = useState("");
  const [createGeneralPath, setCreateGeneralPath] = useState("");
  const [quoteAttachments, setQuoteAttachments] = useState<QuoteAttachment[]>([]);
  const [draftAttachments, setDraftAttachments] = useState<QuoteAttachmentDraft[]>([]);
  const [message, setMessage] = useState("");
  const headers = useMemo(() => authHeaders(token), [token]);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) {
        setMessage("Falha no login. Verifique email e senha.");
        return;
      }
      const data = await response.json();
      setToken(data.token);
      localStorage.setItem(TOKEN_KEY, data.token);
      setUser(data.user);
      setMessage(`Login efetuado como ${data.user.role}.`);
    } catch {
      setMessage("Erro de conexão com a API.");
    }
  }

  async function loadData() {
    if (!token) return;
    try {
      const quoteParams = new URLSearchParams();
      if (filterStatus) quoteParams.set("status", filterStatus);
      if (filterSeller) quoteParams.set("sellerUserId", filterSeller);
      if (filterClientId) quoteParams.set("clientId", filterClientId);
      if (filterCreatedFrom) quoteParams.set("createdFrom", filterCreatedFrom);
      if (filterCreatedTo) quoteParams.set("createdTo", filterCreatedTo);
      if (filterDeliveryFrom) quoteParams.set("deliveryFrom", filterDeliveryFrom);
      if (filterDeliveryTo) quoteParams.set("deliveryTo", filterDeliveryTo);
      const quoteUrl = `${API_URL}/quotes${quoteParams.toString() ? `?${quoteParams.toString()}` : ""}`;

      const [meRes, clientsRes, quotesRes] = await Promise.all([
        fetch(`${API_URL}/system/me`, { headers }),
        fetch(
          `${API_URL}/clients${clientSearch.trim() ? `?search=${encodeURIComponent(clientSearch.trim())}` : ""}`,
          { headers },
        ),
        fetch(quoteUrl, { headers }),
      ]);
      if (!meRes.ok || !clientsRes.ok || !quotesRes.ok) {
        setMessage("Sessao invalida ou API indisponivel.");
        return;
      }
      setUser(await meRes.json());
      setClients(await clientsRes.json());
      setQuotes(await quotesRes.json());
    } catch {
      setMessage("Erro ao carregar dados.");
    }
  }

  async function loadUsers() {
    if (!token || user?.role !== "MASTER") return;
    const response = await fetch(`${API_URL}/users`, { headers });
    if (response.ok) {
      setUsers(await response.json());
    }
  }

  async function createClient(event: FormEvent) {
    event.preventDefault();
    const response = await fetch(`${API_URL}/clients`, {
      method: "POST",
      headers,
      body: JSON.stringify({ name: clientName, email: clientEmail || undefined, phone: clientPhone || undefined }),
    });
    if (!response.ok) {
      setMessage("Nao foi possivel criar cliente.");
      return;
    }
    setClientName("");
    setClientEmail("");
    setClientPhone("");
    await loadData();
  }

  function beginEdit(client: Client) {
    setEditingClientId(client.id);
    setEditingName(client.name);
    setEditingEmail(client.email ?? "");
    setEditingPhone(client.phone ?? "");
  }
  function cancelEdit() {
    setEditingClientId(null);
    setEditingName("");
    setEditingEmail("");
    setEditingPhone("");
  }

  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editingClientId) return;
    const response = await fetch(`${API_URL}/clients/${editingClientId}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ name: editingName, email: editingEmail || undefined, phone: editingPhone || undefined }),
    });
    if (!response.ok) {
      setMessage("Nao foi possivel editar cliente.");
      return;
    }
    cancelEdit();
    await loadData();
  }

  async function deleteClient(client: Client) {
    if (!window.confirm(`Excluir cliente ${client.name}?`)) return;
    const response = await fetch(`${API_URL}/clients/${client.id}`, { method: "DELETE", headers });
    if (!response.ok) {
      setMessage("Nao foi possivel excluir cliente.");
      return;
    }
    await loadData();
  }

  async function createUser(event: FormEvent) {
    event.preventDefault();
    const response = await fetch(`${API_URL}/users`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: newUserName,
        email: newUserEmail,
        password: newUserPassword,
        role: newUserRole,
      }),
    });
    if (!response.ok) {
      setMessage("Nao foi possivel criar usuario.");
      return;
    }
    setNewUserName("");
    setNewUserEmail("");
    setNewUserPassword("");
    setNewUserRole("REPRESENTANTE");
    await loadUsers();
  }

  async function createQuote(event: FormEvent) {
    event.preventDefault();
    const response = await fetch(`${API_URL}/quotes`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        quoteNumber,
        clientId: quoteClientId,
        deliveryLocation: quoteDeliveryLocation || undefined,
        paymentMethod: quotePaymentMethod || undefined,
        orderNotes: quoteOrderNotes || undefined,
        deliveryDeadline: quoteDeliveryDeadline ? new Date(quoteDeliveryDeadline).toISOString() : undefined,
      }),
    });
    if (!response.ok) {
      setMessage("Nao foi possivel criar orcamento.");
      return;
    }
    const created: Quote = await response.json();
    if (draftAttachments.length > 0) {
      for (const item of draftAttachments) {
        await fetch(`${API_URL}/quotes/${created.id}/attachments`, {
          method: "POST",
          headers,
          body: JSON.stringify(item),
        });
      }
    }
    setQuoteNumber("");
    setQuoteClientId("");
    setQuoteDeliveryLocation("");
    setQuotePaymentMethod("");
    setQuoteOrderNotes("");
    setQuoteDeliveryDeadline("");
    setAttachmentQuoteId(created.id);
    setDraftAttachments([]);
    setCreateBudgetFileName("");
    setCreateBudgetPath("");
    setCreateArteFileName("");
    setCreateArtePath("");
    setCreateProofFileName("");
    setCreateProofPath("");
    setCreateGeneralFileName("");
    setCreateGeneralPath("");
    setShowCreateQuotePanel(true);
    setMessage("Orcamento criado. Agora voce pode anexar arquivos nesse orcamento.");
    await loadData();
    await loadAttachmentsForQuote(created.id);
  }

  function beginEditQuote(quote: Quote) {
    setEditingQuoteId(quote.id);
    setEditingQuoteNumber(quote.quoteNumber);
    setEditingQuoteDeliveryLocation(quote.deliveryLocation ?? "");
    setEditingQuotePaymentMethod(quote.paymentMethod ?? "");
    setEditingQuoteOrderNotes(quote.orderNotes ?? "");
    setEditingQuoteDeliveryDeadline(
      quote.deliveryDeadline ? new Date(quote.deliveryDeadline).toISOString().slice(0, 16) : "",
    );
    setAttachmentQuoteId(quote.id);
  }

  function cancelEditQuote() {
    setEditingQuoteId(null);
    setEditingQuoteNumber("");
    setEditingQuoteDeliveryLocation("");
    setEditingQuotePaymentMethod("");
    setEditingQuoteOrderNotes("");
    setEditingQuoteDeliveryDeadline("");
  }

  async function saveEditQuote(event: FormEvent) {
    event.preventDefault();
    if (!editingQuoteId) return;
    const response = await fetch(`${API_URL}/quotes/${editingQuoteId}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        quoteNumber: editingQuoteNumber,
        deliveryLocation: editingQuoteDeliveryLocation || undefined,
        paymentMethod: editingQuotePaymentMethod || undefined,
        orderNotes: editingQuoteOrderNotes || undefined,
        deliveryDeadline: editingQuoteDeliveryDeadline
          ? new Date(editingQuoteDeliveryDeadline).toISOString()
          : undefined,
      }),
    });
    if (!response.ok) {
      setMessage("Nao foi possivel editar orcamento.");
      return;
    }
    cancelEditQuote();
    await loadData();
  }

  async function sendAnalysis(quote: Quote) {
    const response = await fetch(`${API_URL}/quotes/${quote.id}/send-analysis`, {
      method: "POST",
      headers,
    });
    if (!response.ok) {
      setMessage(
        "Nao foi possivel enviar para analise. Verifique campos obrigatorios e anexo ARTE_ORCAMENTO.",
      );
      return;
    }
    await loadData();
  }

  async function deleteQuote(quote: Quote) {
    if (!window.confirm(`Excluir orcamento ${quote.quoteNumber}?`)) return;
    const response = await fetch(`${API_URL}/quotes/${quote.id}`, {
      method: "DELETE",
      headers,
    });
    if (!response.ok) {
      setMessage("Nao foi possivel excluir orcamento.");
      return;
    }
    await loadData();
  }

  async function applyQuoteStatus(quote: Quote, status: string) {
    if (!status) return;
    const payload: { status: string; reason?: string } = { status };
    if (status === "RECUSADO") {
      const reason = window.prompt("Informe o motivo da recusa (minimo 10 caracteres):", "") ?? "";
      if (reason.length < 10) {
        setMessage("Motivo de recusa invalido.");
        return;
      }
      payload.reason = reason;
    }
    const response = await fetch(`${API_URL}/quotes/${quote.id}/status`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      setMessage("Nao foi possivel alterar status do orcamento.");
      return;
    }
    await loadData();
  }

  async function loadAttachmentsForQuote(quoteId: string) {
    if (!quoteId) {
      setQuoteAttachments([]);
      return;
    }
    const response = await fetch(`${API_URL}/quotes/${quoteId}/attachments`, { headers });
    if (!response.ok) {
      setQuoteAttachments([]);
      return;
    }
    setQuoteAttachments(await response.json());
  }

  async function createAttachment(event: FormEvent) {
    event.preventDefault();
    if (!attachmentQuoteId) {
      return;
    }
    const response = await fetch(`${API_URL}/quotes/${attachmentQuoteId}/attachments`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        attachmentType,
        fileName: attachmentFileName,
        mimeType: attachmentMimeType,
        sizeBytes: attachmentSizeBytes,
        storagePath: attachmentStoragePath,
      }),
    });
    if (!response.ok) {
      setMessage("Nao foi possivel anexar arquivo.");
      return;
    }
    setAttachmentFileName("");
    setAttachmentStoragePath("");
    setMessage("Anexo registrado com sucesso.");
    await loadAttachmentsForQuote(attachmentQuoteId);
  }

  function removeDraftAttachment(index: number) {
    setDraftAttachments((prev) => prev.filter((_, i) => i !== index));
  }

  function addDraftAttachment(type: AttachmentType, fileName: string, storagePath: string) {
    if (!fileName || !storagePath) {
      setMessage("Preencha nome e caminho do arquivo.");
      return;
    }
    const draft: QuoteAttachmentDraft = {
      attachmentType: type,
      fileName,
      mimeType: attachmentMimeType,
      sizeBytes: attachmentSizeBytes,
      storagePath,
    };
    setDraftAttachments((prev) => [draft, ...prev]);
    setMessage("Arquivo adicionado ao rascunho.");

    if (type === "ORCAMENTO_APROVADO") {
      setCreateBudgetFileName("");
      setCreateBudgetPath("");
    } else if (type === "ARTE_ORCAMENTO") {
      setCreateArteFileName("");
      setCreateArtePath("");
    } else if (type === "COMPROVANTE") {
      setCreateProofFileName("");
      setCreateProofPath("");
    } else {
      setCreateGeneralFileName("");
      setCreateGeneralPath("");
    }
  }

  async function sendAnalysisById(quoteId: string) {
    if (!quoteId) return;
    const response = await fetch(`${API_URL}/quotes/${quoteId}/send-analysis`, {
      method: "POST",
      headers,
    });
    if (!response.ok) {
      setMessage("Nao foi possivel enviar para analise.");
      return;
    }
    await loadData();
  }

  async function updateUserRole(id: string, role: UserInfo["role"]) {
    const response = await fetch(`${API_URL}/users/${id}/role`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ role }),
    });
    if (!response.ok) {
      setMessage("Nao foi possivel atualizar perfil.");
      return;
    }
    await loadUsers();
  }

  async function toggleUserActive(id: string, active: boolean) {
    const response = await fetch(`${API_URL}/users/${id}/active`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ active }),
    });
    if (!response.ok) {
      setMessage("Nao foi possivel alterar status do usuario.");
      return;
    }
    await loadUsers();
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    setToken("");
    setUser(null);
    setUsers([]);
    setClients([]);
    setQuotes([]);
    cancelEditQuote();
  }

  useEffect(() => {
    void loadData();
  }, [token, clientSearch]);

  useEffect(() => {
    void loadUsers();
  }, [token, user?.role]);

  useEffect(() => {
    void loadAttachmentsForQuote(attachmentQuoteId);
  }, [attachmentQuoteId]);

  if (!token) {
    return (
      <>
        <LoginPage
          email={email}
          password={password}
          onEmailChange={setEmail}
          onPasswordChange={setPassword}
          onSubmit={handleLogin}
        />
        {message ? <p className="message">{message}</p> : null}
      </>
    );
  }

  return (
    <>
      <Routes>
        <Route element={<AppLayout user={user} onLogout={logout} />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage clients={clients} quotes={quotes} />} />
          <Route
            path="/clientes"
            element={
              <ClientsPage
                clients={clients}
                clientName={clientName}
                clientEmail={clientEmail}
                clientPhone={clientPhone}
                clientSearch={clientSearch}
                editingClientId={editingClientId}
                editingName={editingName}
                editingEmail={editingEmail}
                editingPhone={editingPhone}
                setClientName={setClientName}
                setClientEmail={setClientEmail}
                setClientPhone={setClientPhone}
                setClientSearch={setClientSearch}
                setEditingName={setEditingName}
                setEditingEmail={setEditingEmail}
                setEditingPhone={setEditingPhone}
                createClient={createClient}
                beginEdit={beginEdit}
                cancelEdit={cancelEdit}
                saveEdit={saveEdit}
                deleteClient={deleteClient}
              />
            }
          />
          <Route
            path="/orcamentos"
            element={
              <QuotesPage
                clients={clients}
                quotes={quotes}
                currentUserRole={user?.role}
                quoteNumber={quoteNumber}
                quoteClientId={quoteClientId}
                quoteDeliveryLocation={quoteDeliveryLocation}
                quotePaymentMethod={quotePaymentMethod}
                quoteOrderNotes={quoteOrderNotes}
                quoteDeliveryDeadline={quoteDeliveryDeadline}
                editingQuoteId={editingQuoteId}
                editingQuoteNumber={editingQuoteNumber}
                editingQuoteDeliveryLocation={editingQuoteDeliveryLocation}
                editingQuotePaymentMethod={editingQuotePaymentMethod}
                editingQuoteOrderNotes={editingQuoteOrderNotes}
                editingQuoteDeliveryDeadline={editingQuoteDeliveryDeadline}
                onQuoteNumberChange={setQuoteNumber}
                onQuoteClientIdChange={setQuoteClientId}
                onQuoteDeliveryLocationChange={setQuoteDeliveryLocation}
                onQuotePaymentMethodChange={setQuotePaymentMethod}
                onQuoteOrderNotesChange={setQuoteOrderNotes}
                onQuoteDeliveryDeadlineChange={setQuoteDeliveryDeadline}
                onEditingQuoteNumberChange={setEditingQuoteNumber}
                onEditingQuoteDeliveryLocationChange={setEditingQuoteDeliveryLocation}
                onEditingQuotePaymentMethodChange={setEditingQuotePaymentMethod}
                onEditingQuoteOrderNotesChange={setEditingQuoteOrderNotes}
                onEditingQuoteDeliveryDeadlineChange={setEditingQuoteDeliveryDeadline}
                onCreateQuote={createQuote}
                onBeginEditQuote={beginEditQuote}
                onCancelEditQuote={cancelEditQuote}
                onSaveEditQuote={saveEditQuote}
                onSendAnalysis={sendAnalysis}
                onDeleteQuote={deleteQuote}
                onApplyStatus={applyQuoteStatus}
                onSendAnalysisById={sendAnalysisById}
                showCreatePanel={showCreateQuotePanel}
                onToggleCreatePanel={() => setShowCreateQuotePanel((prev) => !prev)}
                filterCreatedFrom={filterCreatedFrom}
                filterCreatedTo={filterCreatedTo}
                filterSeller={filterSeller}
                filterClientId={filterClientId}
                filterDeliveryFrom={filterDeliveryFrom}
                filterDeliveryTo={filterDeliveryTo}
                filterStatus={filterStatus}
                onFilterCreatedFromChange={setFilterCreatedFrom}
                onFilterCreatedToChange={setFilterCreatedTo}
                onFilterSellerChange={setFilterSeller}
                onFilterClientIdChange={setFilterClientId}
                onFilterDeliveryFromChange={setFilterDeliveryFrom}
                onFilterDeliveryToChange={setFilterDeliveryTo}
                onFilterStatusChange={setFilterStatus}
                onApplyFilters={loadData}
                attachmentQuoteId={attachmentQuoteId}
                attachmentType={attachmentType}
                attachmentFileName={attachmentFileName}
                attachmentMimeType={attachmentMimeType}
                attachmentSizeBytes={attachmentSizeBytes}
                attachmentStoragePath={attachmentStoragePath}
                quoteAttachments={quoteAttachments}
                draftAttachments={draftAttachments}
                onAttachmentQuoteIdChange={setAttachmentQuoteId}
                onAttachmentTypeChange={setAttachmentType}
                onAttachmentFileNameChange={setAttachmentFileName}
                onAttachmentMimeTypeChange={setAttachmentMimeType}
                onAttachmentSizeBytesChange={setAttachmentSizeBytes}
                onAttachmentStoragePathChange={setAttachmentStoragePath}
                onCreateAttachment={createAttachment}
                onRemoveDraftAttachment={removeDraftAttachment}
                createBudgetFileName={createBudgetFileName}
                createBudgetPath={createBudgetPath}
                createArteFileName={createArteFileName}
                createArtePath={createArtePath}
                createProofFileName={createProofFileName}
                createProofPath={createProofPath}
                createGeneralFileName={createGeneralFileName}
                createGeneralPath={createGeneralPath}
                onCreateBudgetFileNameChange={setCreateBudgetFileName}
                onCreateBudgetPathChange={setCreateBudgetPath}
                onCreateArteFileNameChange={setCreateArteFileName}
                onCreateArtePathChange={setCreateArtePath}
                onCreateProofFileNameChange={setCreateProofFileName}
                onCreateProofPathChange={setCreateProofPath}
                onCreateGeneralFileNameChange={setCreateGeneralFileName}
                onCreateGeneralPathChange={setCreateGeneralPath}
                onAddDraftAttachment={addDraftAttachment}
              />
            }
          />
          <Route
            path="/usuarios"
            element={
              <UsersPage
                users={users}
                currentUserRole={user?.role}
                newUserName={newUserName}
                newUserEmail={newUserEmail}
                newUserPassword={newUserPassword}
                newUserRole={newUserRole}
                onNameChange={setNewUserName}
                onEmailChange={setNewUserEmail}
                onPasswordChange={setNewUserPassword}
                onRoleChange={setNewUserRole}
                onCreateUser={createUser}
                onUpdateRole={updateUserRole}
                onToggleActive={toggleUserActive}
              />
            }
          />
        </Route>
      </Routes>
      {message ? <p className="message">{message}</p> : null}
      <footer className="footer">API: {API_URL}</footer>
    </>
  );
}

export default App;
