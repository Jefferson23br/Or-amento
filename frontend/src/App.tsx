import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { API_URL, TOKEN_KEY, authHeaders, authHeadersBearer, fetchQuoteAttachmentUpload } from "./lib/api";
import { AppLayout } from "./layout/AppLayout";
import { ClientsPage } from "./pages/ClientsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { QuotesPage } from "./pages/QuotesPage";
import { UsersPage } from "./pages/UsersPage";
import { ErrorDialog } from "./components/ErrorDialog";
import type { AttachmentType, Client, Quote, QuoteAttachment, UserInfo } from "./types";
import { ATTACHMENT_SLOTS, type DraftFilesByType } from "./types";

/** Campos comerciais obrigatórios (observações são opcionais). */
function validateQuoteComercialCore(q: {
  quoteNumber?: string;
  clientId?: string;
  deliveryLocation?: string;
  paymentMethod?: string;
}): string | null {
  if (!q.quoteNumber?.trim()) return "Preencha o N. do orcamento.";
  if (!q.clientId?.trim()) return "Selecione o cliente.";
  if (!q.deliveryLocation?.trim()) return "Preencha o local de entrega.";
  if (!q.paymentMethod?.trim()) return "Preencha a forma de pagamento.";
  return null;
}

function hasArteAndOrcamentoAprovadoAnexos(list: QuoteAttachment[]): boolean {
  return (
    list.some((a) => a.attachmentType === "ARTE_ORCAMENTO") &&
    list.some((a) => a.attachmentType === "ORCAMENTO_APROVADO")
  );
}

function App() {
  const navigate = useNavigate();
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
  /** Valores ao abrir edicao — para saber se Salvar precisa chamar a API. */
  const [quoteEditBaseline, setQuoteEditBaseline] = useState<{
    quoteNumber: string;
    deliveryLocation: string;
    paymentMethod: string;
    orderNotes: string;
    deliveryDeadline: string;
  } | null>(null);
  const [showCreateQuotePanel, setShowCreateQuotePanel] = useState(false);
  const [filterCreatedFrom, setFilterCreatedFrom] = useState("");
  const [filterCreatedTo, setFilterCreatedTo] = useState("");
  const [filterSeller, setFilterSeller] = useState("");
  const [filterClientId, setFilterClientId] = useState("");
  const [filterDeliveryFrom, setFilterDeliveryFrom] = useState("");
  const [filterDeliveryTo, setFilterDeliveryTo] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [attachmentQuoteId, setAttachmentQuoteId] = useState("");
  const [quoteAttachments, setQuoteAttachments] = useState<QuoteAttachment[]>([]);
  const [draftFilesByType, setDraftFilesByType] = useState<DraftFilesByType>({});
  const [quoteWorkspaceBusy, setQuoteWorkspaceBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errorModal, setErrorModal] = useState<string | null>(null);
  const headers = useMemo(() => authHeaders(token), [token]);
  const headersBearer = useMemo(() => authHeadersBearer(token), [token]);

  async function readApiError(response: Response, fallback: string) {
    try {
      const data = (await response.json()) as { message?: string };
      if (data?.message) return data.message;
      return fallback;
    } catch {
      return fallback;
    }
  }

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
      setMessage("");
      navigate("/dashboard", { replace: true });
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
        // Lista completa para dashboard, orcamentos e filtros; busca na tela Clientes e so local.
        fetch(`${API_URL}/clients`, { headers }),
        fetch(quoteUrl, { headers }),
      ]);
      if (!meRes.ok) {
        if (meRes.status === 401) {
          localStorage.removeItem(TOKEN_KEY);
          setToken("");
          setUser(null);
          setClients([]);
          setQuotes([]);
          setMessage("Sessao expirada. Entre novamente.");
        } else {
          setMessage("Sessao invalida ou API indisponivel.");
        }
        return;
      }
      if (!clientsRes.ok || !quotesRes.ok) {
        setMessage("Nao foi possivel carregar clientes ou orcamentos.");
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
    const response = await fetch(`${API_URL}/clients/${client.id}`, { method: "DELETE", headers: headersBearer });
    if (!response.ok) {
      setErrorModal(await readApiError(response, "Nao foi possivel excluir cliente."));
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
    const missing = validateQuoteComercialCore({
      quoteNumber,
      clientId: quoteClientId,
      deliveryLocation: quoteDeliveryLocation,
      paymentMethod: quotePaymentMethod,
    });
    if (missing) {
      setErrorModal(missing);
      return;
    }
    setQuoteWorkspaceBusy(true);
    try {
      const comercial = {
        deliveryLocation: quoteDeliveryLocation.trim(),
        paymentMethod: quotePaymentMethod.trim(),
        orderNotes: quoteOrderNotes?.trim() ? quoteOrderNotes.trim() : undefined,
      };
      const response = await fetch(`${API_URL}/quotes`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          quoteNumber: quoteNumber.trim(),
          clientId: quoteClientId,
          ...comercial,
          ...(user?.role === "REPRESENTANTE"
            ? {}
            : { deliveryDeadline: quoteDeliveryDeadline ? new Date(quoteDeliveryDeadline).toISOString() : undefined }),
        }),
      });
      if (!response.ok) {
        setErrorModal(await readApiError(response, "Nao foi possivel criar orcamento."));
        return;
      }
      const created = (await response.json()) as Quote;
      for (const slot of ATTACHMENT_SLOTS) {
        for (const file of draftFilesByType[slot.type] ?? []) {
          const up = await fetchQuoteAttachmentUpload(token, created.id, slot.type, file);
          if (!up.ok) {
            setErrorModal(
              await readApiError(
                up,
                `Orcamento criado, mas falhou o upload de ${slot.title}: ${file.name}`,
              ),
            );
            await loadData();
            await loadAttachmentsForQuote(created.id);
            beginEditQuote(created);
            setDraftFilesByType({});
            setQuoteNumber("");
            setQuoteDeliveryLocation("");
            setQuotePaymentMethod("");
            setQuoteOrderNotes("");
            setQuoteDeliveryDeadline("");
            return;
          }
        }
      }
      setDraftFilesByType({});
      setQuoteNumber("");
      setQuoteDeliveryLocation("");
      setQuotePaymentMethod("");
      setQuoteOrderNotes("");
      setQuoteDeliveryDeadline("");
      beginEditQuote(created);
      setMessage(
        "Orcamento salvo. Os anexos estao abaixo: envie o que faltar ao servidor e use Enviar para analise quando estiver pronto.",
      );
      await loadData();
      await loadAttachmentsForQuote(created.id);
    } finally {
      setQuoteWorkspaceBusy(false);
    }
  }

  function beginEditQuote(quote: Quote) {
    setShowCreateQuotePanel(true);
    setEditingQuoteId(quote.id);
    setQuoteClientId(quote.clientId ?? "");
    setEditingQuoteNumber(quote.quoteNumber);
    setEditingQuoteDeliveryLocation(quote.deliveryLocation ?? "");
    setEditingQuotePaymentMethod(quote.paymentMethod ?? "");
    setEditingQuoteOrderNotes(quote.orderNotes ?? "");
    setEditingQuoteDeliveryDeadline(
      quote.deliveryDeadline ? new Date(quote.deliveryDeadline).toISOString().slice(0, 16) : "",
    );
    setAttachmentQuoteId(quote.id);
    setQuoteEditBaseline({
      quoteNumber: quote.quoteNumber,
      deliveryLocation: quote.deliveryLocation ?? "",
      paymentMethod: quote.paymentMethod ?? "",
      orderNotes: quote.orderNotes ?? "",
      deliveryDeadline: quote.deliveryDeadline
        ? new Date(quote.deliveryDeadline).toISOString().slice(0, 16)
        : "",
    });
  }

  function cancelEditQuote() {
    setEditingQuoteId(null);
    setEditingQuoteNumber("");
    setEditingQuoteDeliveryLocation("");
    setEditingQuotePaymentMethod("");
    setEditingQuoteOrderNotes("");
    setEditingQuoteDeliveryDeadline("");
    setQuoteEditBaseline(null);
    setShowCreateQuotePanel(false);
  }

  /** Cancela edicao e fecha o painel de documentos (botao Cancelar na UI). */
  function cancelEditQuoteAndCloseDocuments() {
    cancelEditQuote();
    setAttachmentQuoteId("");
    setQuoteAttachments([]);
  }

  function toggleCreateQuotePanel() {
    if (!showCreateQuotePanel) {
      cancelEditQuote();
      setAttachmentQuoteId("");
      setDraftFilesByType({});
      setQuoteNumber("");
      setQuoteClientId("");
      setQuoteDeliveryLocation("");
      setQuotePaymentMethod("");
      setQuoteOrderNotes("");
      setQuoteDeliveryDeadline("");
    }
    setShowCreateQuotePanel(!showCreateQuotePanel);
  }

  async function saveEditQuote(event: FormEvent): Promise<boolean> {
    event.preventDefault();
    const quoteId = editingQuoteId;
    if (!quoteId) return false;

    const missing = validateQuoteComercialCore({
      quoteNumber: editingQuoteNumber,
      clientId: quoteClientId,
      deliveryLocation: editingQuoteDeliveryLocation,
      paymentMethod: editingQuotePaymentMethod,
    });
    if (missing) {
      setErrorModal(missing);
      return false;
    }

    setQuoteWorkspaceBusy(true);
    try {
      const baseline = quoteEditBaseline;
      const hasFormChanges =
        !baseline ||
        editingQuoteNumber !== baseline.quoteNumber ||
        editingQuoteDeliveryLocation !== baseline.deliveryLocation ||
        editingQuotePaymentMethod !== baseline.paymentMethod ||
        editingQuoteOrderNotes !== baseline.orderNotes ||
        editingQuoteDeliveryDeadline !== baseline.deliveryDeadline;

      if (!hasFormChanges) {
        setMessage("Nenhuma alteracao nos campos. Painel fechado.");
        cancelEditQuoteAndCloseDocuments();
        return true;
      }

      const comercial = {
        deliveryLocation: editingQuoteDeliveryLocation.trim(),
        paymentMethod: editingQuotePaymentMethod.trim(),
        orderNotes: editingQuoteOrderNotes?.trim() ? editingQuoteOrderNotes.trim() : undefined,
      };
      const response = await fetch(`${API_URL}/quotes/${quoteId}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          quoteNumber: editingQuoteNumber.trim(),
          ...comercial,
          ...(user?.role === "REPRESENTANTE"
            ? {}
            : {
                deliveryDeadline: editingQuoteDeliveryDeadline
                  ? new Date(editingQuoteDeliveryDeadline).toISOString()
                  : undefined,
              }),
        }),
      });
      if (!response.ok) {
        setErrorModal(await readApiError(response, "Nao foi possivel editar orcamento."));
        return false;
      }
      await loadAttachmentsForQuote(quoteId);
      cancelEditQuoteAndCloseDocuments();
      await loadData();
      setMessage("Alteracoes gravadas. Painel fechado.");
      return true;
    } finally {
      setQuoteWorkspaceBusy(false);
    }
  }

  async function sendAnalysis(quote: Quote) {
    const missing = validateQuoteComercialCore({
      quoteNumber: quote.quoteNumber,
      clientId: quote.clientId,
      deliveryLocation: quote.deliveryLocation,
      paymentMethod: quote.paymentMethod,
    });
    if (missing) {
      setErrorModal(`${missing} Edite o orcamento antes de enviar.`);
      return;
    }
    const attRes = await fetch(`${API_URL}/quotes/${quote.id}/attachments`, { headers });
    if (!attRes.ok) {
      setErrorModal(await readApiError(attRes, "Nao foi possivel verificar anexos."));
      return;
    }
    let attList: QuoteAttachment[];
    try {
      attList = (await attRes.json()) as QuoteAttachment[];
    } catch {
      setErrorModal("Resposta invalida ao listar anexos.");
      return;
    }
    if (!hasArteAndOrcamentoAprovadoAnexos(attList)) {
      setErrorModal(
        "Para enviar em analise e obrigatorio ter no servidor: anexo «Arte do orcamento» e anexo «Orcamento aprovado».",
      );
      return;
    }
    const response = await fetch(`${API_URL}/quotes/${quote.id}/send-analysis`, {
      method: "POST",
      headers: headersBearer,
    });
    if (!response.ok) {
      setErrorModal(
        await readApiError(
          response,
          "Nao foi possivel enviar para analise. Verifique campos e anexos obrigatorios.",
        ),
      );
      return;
    }
    await loadData();
  }

  async function deleteQuote(quote: Quote) {
    if (!window.confirm(`Excluir orcamento ${quote.quoteNumber}?`)) return;
    const response = await fetch(`${API_URL}/quotes/${quote.id}`, {
      method: "DELETE",
      headers: headersBearer,
    });
    if (!response.ok) {
      setErrorModal(await readApiError(response, "Nao foi possivel excluir orcamento."));
      return;
    }
    await loadData();
  }

  async function applyQuoteStatus(quote: Quote, status: string) {
    if (!status) return;
    const payload: { status: string; reason?: string } = { status };
    if (status === "RECUSADO") {
      const reason = window.prompt("Informe o motivo da reprovacao (minimo 10 caracteres):", "") ?? "";
      if (reason.length < 10) {
        setErrorModal("Motivo de reprovacao invalido (minimo 10 caracteres).");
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
      setErrorModal(await readApiError(response, "Nao foi possivel alterar status do orcamento."));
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
      setErrorModal(await readApiError(response, "Nao foi possivel carregar anexos deste orcamento."));
      return;
    }
    try {
      setQuoteAttachments(await response.json());
    } catch {
      setErrorModal("Resposta invalida ao listar anexos. Atualize o backend (serializacao de anexos).");
      setQuoteAttachments([]);
    }
  }

  async function uploadAttachmentToQuote(
    quoteId: string,
    type: AttachmentType,
    file: File,
    silent?: boolean,
  ): Promise<boolean> {
    const response = await fetchQuoteAttachmentUpload(token, quoteId, type, file);
    if (!response.ok) {
      setErrorModal(
        await readApiError(response, "Nao foi possivel enviar o arquivo. Apenas imagem ou PDF. Max 100 MB."),
      );
      return false;
    }
    if (!silent) setMessage("Anexo enviado com sucesso.");
    else setMessage(`Enviado: ${file.name}`);
    await loadAttachmentsForQuote(quoteId);
    return true;
  }

  async function uploadQuoteAttachment(
    type: AttachmentType,
    file: File,
    silentSuccess = false,
  ): Promise<boolean> {
    if (!attachmentQuoteId) {
      setErrorModal(
        "Nao ha orcamento em edicao com ID no painel. Em «Novo orcamento», use os anexos de rascunho e clique Salvar (os ficheiros sobem apos criar o orcamento). Se estiver a editar, feche e volte a abrir «Editar».",
      );
      return false;
    }
    return uploadAttachmentToQuote(attachmentQuoteId, type, file, silentSuccess);
  }

  function addDraftFiles(type: AttachmentType, files: FileList | null) {
    if (!files?.length) return;
    const added = Array.from(files);
    setDraftFilesByType((prev) => ({
      ...prev,
      [type]: [...(prev[type] ?? []), ...added],
    }));
    setMessage(
      `${added.length} ficheiro(s) em rascunho (${type}). Ainda nao ha pedido HTTP: use «Salvar» para criar o orcamento e enviar; no explorador use a aba Rede (F12), nao o separador Console, para ver os POST.`,
    );
  }

  function removeDraftFile(type: AttachmentType, index: number) {
    setDraftFilesByType((prev) => {
      const arr = [...(prev[type] ?? [])];
      arr.splice(index, 1);
      const next = { ...prev };
      if (arr.length) next[type] = arr;
      else delete next[type];
      return next;
    });
  }

  async function deleteServerAttachment(quoteId: string, attachmentId: string) {
    if (!window.confirm("Remover este arquivo do orcamento?")) return;
    const response = await fetch(`${API_URL}/quotes/${quoteId}/attachments/${attachmentId}`, {
      method: "DELETE",
      headers: headersBearer,
    });
    if (!response.ok) {
      setErrorModal(await readApiError(response, "Nao foi possivel remover o anexo."));
      return;
    }
    await loadAttachmentsForQuote(quoteId);
  }

  async function sendAnalysisById(quoteId: string) {
    if (!quoteId) return;
    const quote = quotes.find((q) => q.id === quoteId);
    if (!quote) {
      setErrorModal("Orcamento nao encontrado na lista. Aplique filtros ou atualize a pagina.");
      return;
    }
    const missing = validateQuoteComercialCore({
      quoteNumber: quote.quoteNumber,
      clientId: quote.clientId,
      deliveryLocation: quote.deliveryLocation,
      paymentMethod: quote.paymentMethod,
    });
    if (missing) {
      setErrorModal(`${missing} Corrija os dados e guarde antes de enviar.`);
      return;
    }
    const attRes = await fetch(`${API_URL}/quotes/${quoteId}/attachments`, { headers });
    if (!attRes.ok) {
      setErrorModal(await readApiError(attRes, "Nao foi possivel verificar anexos."));
      return;
    }
    let attList: QuoteAttachment[];
    try {
      attList = (await attRes.json()) as QuoteAttachment[];
    } catch {
      setErrorModal("Resposta invalida ao listar anexos.");
      return;
    }
    if (!hasArteAndOrcamentoAprovadoAnexos(attList)) {
      setErrorModal(
        "Para enviar em analise e obrigatorio ter no servidor: anexo «Arte do orcamento» e anexo «Orcamento aprovado».",
      );
      return;
    }
    const response = await fetch(`${API_URL}/quotes/${quoteId}/send-analysis`, {
      method: "POST",
      headers: headersBearer,
    });
    if (!response.ok) {
      setErrorModal(
        await readApiError(
          response,
          "Nao foi possivel enviar para analise. Verifique campos e anexos obrigatorios.",
        ),
      );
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
    cancelEditQuoteAndCloseDocuments();
  }

  useEffect(() => {
    void loadData();
  }, [token]);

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
          message={message}
        />
      </>
    );
  }

  return (
    <>
      <Routes>
        <Route element={<AppLayout user={user} onLogout={logout} />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage token={token} user={user} />} />
          <Route
            path="/clientes"
            element={
              <ClientsPage
                currentUserRole={user?.role}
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
                token={token}
                showError={setErrorModal}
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
                onCancelEditQuote={cancelEditQuoteAndCloseDocuments}
                onSaveEditQuote={saveEditQuote}
                onSendAnalysis={sendAnalysis}
                onDeleteQuote={deleteQuote}
                onApplyStatus={applyQuoteStatus}
                onSendAnalysisById={sendAnalysisById}
                showCreatePanel={showCreateQuotePanel}
                onToggleCreatePanel={toggleCreateQuotePanel}
                workspaceSubmitting={quoteWorkspaceBusy}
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
                quoteAttachments={quoteAttachments}
                draftFilesByType={draftFilesByType}
                onAddDraftFiles={addDraftFiles}
                onRemoveDraftFile={removeDraftFile}
                onUploadAttachment={uploadQuoteAttachment}
                onDeleteServerAttachment={deleteServerAttachment}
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
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
      {message ? <p className="message">{message}</p> : null}
      <ErrorDialog message={errorModal} onClose={() => setErrorModal(null)} />
      <footer className="footer">API: {API_URL}</footer>
    </>
  );
}

export default App;
