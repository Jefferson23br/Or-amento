import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { API_URL, TOKEN_KEY, authHeaders, authHeadersBearer, fetchQuoteAttachmentUpload } from "./lib/api";
import { hasMenuPermission, hasUiPermission } from "./lib/permissions";
import { AppLayout } from "./layout/AppLayout";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { PermissionsPage } from "./pages/PermissionsPage";
import { ProfilePage } from "./pages/ProfilePage";
import { QuotesPage } from "./pages/QuotesPage";
import { UsersPage } from "./pages/UsersPage";
import { ErrorDialog } from "./components/ErrorDialog";
import type {
  AttachmentType,
  Client,
  MenuPermission,
  Quote,
  QuoteAttachment,
  SellerOption,
  UiPermission,
  UserInfo,
} from "./types";
import { ATTACHMENT_SLOTS, type DraftFilesByType } from "./types";

/** Campos comerciais obrigatorios para salvar orcamento. */
function validateQuoteComercialCore(q: {
  quoteNumber?: string;
  clientName?: string;
  deliveryLocation?: string;
  paymentMethod?: string;
  orderNotes?: string;
}): string | null {
  if (!q.quoteNumber?.trim()) return "Preencha o N. do orcamento.";
  if (!q.clientName?.trim()) return "Preencha o cliente/contratante.";
  if (!q.deliveryLocation?.trim()) return "Preencha o local de entrega.";
  if (!q.paymentMethod?.trim()) return "Preencha a forma de pagamento.";
  if (!q.orderNotes?.trim()) return "Preencha as observacoes.";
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
  const location = useLocation();
  const [email, setEmail] = useState("jeffersonlima@jeffersonlima.net.br");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState(localStorage.getItem(TOKEN_KEY) ?? "");
  const [user, setUser] = useState<UserInfo | null>(null);
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [sellerOptions, setSellerOptions] = useState<SellerOption[]>([]);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRole, setNewUserRole] = useState<UserInfo["role"]>("REPRESENTANTE");
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileCurrentPassword, setProfileCurrentPassword] = useState("");
  const [profileNewPassword, setProfileNewPassword] = useState("");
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
  const canDashboard = hasMenuPermission(user, "DASHBOARD");
  const canOrcamentos = hasMenuPermission(user, "ORCAMENTOS");
  const canPerfil = hasMenuPermission(user, "PERFIL");
  const canUsuarios = hasMenuPermission(user, "USUARIOS");
  const canPermissoes = hasMenuPermission(user, "PERMISSOES");
  const canDashboardView = hasUiPermission(user, "DASHBOARD_VIEW");
  const canFilterCreatedAt = hasUiPermission(user, "ORCAMENTOS_FILTER_CREATED_AT");
  const canFilterSeller = hasUiPermission(user, "ORCAMENTOS_FILTER_SELLER");
  const canFilterClient = hasUiPermission(user, "ORCAMENTOS_FILTER_CLIENT");
  const canFilterDelivery = hasUiPermission(user, "ORCAMENTOS_FILTER_DELIVERY_DEADLINE");
  const canFilterStatus = hasUiPermission(user, "ORCAMENTOS_FILTER_STATUS");
  const canListView = hasUiPermission(user, "ORCAMENTOS_LIST_VIEW");
  const canActionEdit = hasUiPermission(user, "ORCAMENTOS_ACTION_EDIT");
  const canActionSendAnalysis = hasUiPermission(user, "ORCAMENTOS_ACTION_SEND_ANALYSIS");
  const canActionChangeStatus = hasUiPermission(user, "ORCAMENTOS_ACTION_CHANGE_STATUS");
  const canActionDelete = hasUiPermission(user, "ORCAMENTOS_ACTION_DELETE");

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
      setProfileName(data.user.name ?? "");
      setProfileEmail(data.user.email ?? "");
      setMessage("");
      navigate("/dashboard", { replace: true });
    } catch {
      setMessage("Erro de conexão com a API.");
    }
  }

  async function loadData() {
    if (!token) return;
    try {
      const meRes = await fetch(`${API_URL}/system/me`, { headers });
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
      const me = (await meRes.json()) as UserInfo;
      setUser(me);
      setProfileName(me.name ?? "");
      setProfileEmail(me.email ?? "");

      const canReadQuotes = hasMenuPermission(me, "ORCAMENTOS");
      if (!canReadQuotes) {
        setClients([]);
        setQuotes([]);
        setSellerOptions([]);
        return;
      }

      const quoteParams = new URLSearchParams();
      if (filterStatus) quoteParams.set("status", filterStatus);
      if (filterSeller) quoteParams.set("sellerUserId", filterSeller);
      if (filterClientId) quoteParams.set("clientId", filterClientId);
      if (filterCreatedFrom) quoteParams.set("createdFrom", filterCreatedFrom);
      if (filterCreatedTo) quoteParams.set("createdTo", filterCreatedTo);
      if (filterDeliveryFrom) quoteParams.set("deliveryFrom", filterDeliveryFrom);
      if (filterDeliveryTo) quoteParams.set("deliveryTo", filterDeliveryTo);
      const quoteUrl = `${API_URL}/quotes${quoteParams.toString() ? `?${quoteParams.toString()}` : ""}`;

      const [clientsRes, quotesRes, sellersRes] = await Promise.all([
        fetch(`${API_URL}/clients`, { headers }),
        fetch(quoteUrl, { headers }),
        fetch(`${API_URL}/users/sellers`, { headers }),
      ]);
      if (!clientsRes.ok || !quotesRes.ok || !sellersRes.ok) {
        setMessage("Nao foi possivel carregar clientes, orcamentos ou representantes.");
        return;
      }
      setClients(await clientsRes.json());
      setQuotes(await quotesRes.json());
      setSellerOptions(await sellersRes.json());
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
      clientName: quoteClientId,
      deliveryLocation: quoteDeliveryLocation,
      paymentMethod: quotePaymentMethod,
      orderNotes: quoteOrderNotes,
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
          clientName: quoteClientId.trim(),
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
      setShowCreateQuotePanel(false);
      setEditingQuoteId(null);
      setAttachmentQuoteId("");
      setQuoteAttachments([]);
      setMessage("Orcamento salvo com sucesso.");
      await loadData();
    } finally {
      setQuoteWorkspaceBusy(false);
    }
  }

  function beginEditQuote(quote: Quote) {
    setShowCreateQuotePanel(true);
    setEditingQuoteId(quote.id);
    setQuoteClientId(quote.client?.name ?? "");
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

  function openCreateQuotePanelFromMenu() {
    cancelEditQuote();
    setAttachmentQuoteId("");
    setQuoteAttachments([]);
    setDraftFilesByType({});
    setQuoteNumber("");
    setQuoteClientId("");
    setQuoteDeliveryLocation("");
    setQuotePaymentMethod("");
    setQuoteOrderNotes("");
    setQuoteDeliveryDeadline("");
    setShowCreateQuotePanel(true);
  }

  function closeCreateQuotePanelToList() {
    cancelEditQuoteAndCloseDocuments();
    setShowCreateQuotePanel(false);
  }

  async function saveEditQuote(event: FormEvent): Promise<boolean> {
    event.preventDefault();
    const quoteId = editingQuoteId;
    if (!quoteId) return false;

    const missing = validateQuoteComercialCore({
      quoteNumber: editingQuoteNumber,
      clientName: quoteClientId,
      deliveryLocation: editingQuoteDeliveryLocation,
      paymentMethod: editingQuotePaymentMethod,
      orderNotes: editingQuoteOrderNotes,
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
          clientName: quoteClientId.trim(),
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
      clientName: quote.client?.name,
      deliveryLocation: quote.deliveryLocation,
      paymentMethod: quote.paymentMethod,
      orderNotes: quote.orderNotes,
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
      clientName: quote.client?.name,
      deliveryLocation: quote.deliveryLocation,
      paymentMethod: quote.paymentMethod,
      orderNotes: quote.orderNotes,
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

  async function resetUserPassword(id: string) {
    const newPassword = window.prompt("Digite a nova senha (minimo 6 caracteres):", "") ?? "";
    if (newPassword.trim().length < 6) {
      setErrorModal("Senha invalida. Minimo de 6 caracteres.");
      return;
    }
    const response = await fetch(`${API_URL}/users/${id}/password`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ password: newPassword.trim() }),
    });
    if (!response.ok) {
      setErrorModal(await readApiError(response, "Nao foi possivel redefinir senha do usuario."));
      return;
    }
    setMessage("Senha do usuario alterada com sucesso.");
  }

  async function updateUserPermissions(id: string, menuPermissions: MenuPermission[]) {
    const response = await fetch(`${API_URL}/users/${id}/permissions`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ menuPermissions }),
    });
    if (!response.ok) {
      setErrorModal(await readApiError(response, "Nao foi possivel atualizar permissoes do usuario."));
      return;
    }
    await loadUsers();
  }

  async function updateUserUiPermissions(id: string, uiPermissions: UiPermission[]) {
    const response = await fetch(`${API_URL}/users/${id}/ui-permissions`, {
      method: "PUT",
      headers,
      body: JSON.stringify({ uiPermissions }),
    });
    if (!response.ok) {
      setErrorModal(await readApiError(response, "Nao foi possivel atualizar permissoes de interface do usuario."));
      return;
    }
    await loadUsers();
  }

  async function saveMyProfile(event: FormEvent) {
    event.preventDefault();
    const payload: Record<string, string> = {
      name: profileName.trim(),
      email: profileEmail.trim(),
    };
    if (profileNewPassword.trim()) {
      payload.currentPassword = profileCurrentPassword;
      payload.newPassword = profileNewPassword;
    }
    const response = await fetch(`${API_URL}/users/me`, {
      method: "PUT",
      headers,
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      setErrorModal(await readApiError(response, "Nao foi possivel atualizar perfil."));
      return;
    }
    const me = (await response.json()) as UserInfo;
    setUser(me);
    setProfileName(me.name);
    setProfileEmail(me.email);
    setProfileCurrentPassword("");
    setProfileNewPassword("");
    setMessage("Perfil atualizado com sucesso.");
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    setToken("");
    setUser(null);
    setUsers([]);
    setClients([]);
    setQuotes([]);
    setSellerOptions([]);
    setProfileName("");
    setProfileEmail("");
    setProfileCurrentPassword("");
    setProfileNewPassword("");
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

  useEffect(() => {
    if (!canOrcamentos) return;
    if (location.pathname === "/orcamentos/criar") {
      openCreateQuotePanelFromMenu();
      return;
    }
    if (location.pathname === "/orcamentos" || location.pathname === "/orcamentos/listar") {
      closeCreateQuotePanelToList();
    }
  }, [location.pathname, canOrcamentos]);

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
          <Route
            path="/dashboard"
            element={
              canDashboard ? (
                canDashboardView ? (
                  <DashboardPage token={token} user={user} canReadOrcamentos={canOrcamentos} />
                ) : (
                  <section className="card">
                    <h2>Acesso negado</h2>
                    <p>Este usuario nao possui permissao para visualizar o Dashboard.</p>
                  </section>
                )
              ) : (
                <section className="card">
                  <h2>Acesso negado</h2>
                  <p>Este usuario nao possui permissao para Dashboard.</p>
                </section>
              )
            }
          />
          <Route
            path="/perfil"
            element={canPerfil ? (
              <ProfilePage
                name={profileName}
                email={profileEmail}
                currentPassword={profileCurrentPassword}
                newPassword={profileNewPassword}
                onNameChange={setProfileName}
                onEmailChange={setProfileEmail}
                onCurrentPasswordChange={setProfileCurrentPassword}
                onNewPasswordChange={setProfileNewPassword}
                onSubmit={saveMyProfile}
              />
            ) : (
              <section className="card">
                <h2>Acesso negado</h2>
                <p>Este usuario nao possui permissao para Perfil.</p>
              </section>
            )}
          />
          <Route
            path="/orcamentos"
            element={<Navigate to="/orcamentos/listar" replace />}
          />
          <Route
            path="/orcamentos/listar"
            element={canOrcamentos ? (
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
                sellerOptions={sellerOptions}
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
                canFilterCreatedAt={canFilterCreatedAt}
                canFilterSeller={canFilterSeller}
                canFilterClient={canFilterClient}
                canFilterDelivery={canFilterDelivery}
                canFilterStatus={canFilterStatus}
                canListView={canListView}
                canActionEdit={canActionEdit}
                canActionSendAnalysis={canActionSendAnalysis}
                canActionChangeStatus={canActionChangeStatus}
                canActionDelete={canActionDelete}
              />
            ) : (
              <section className="card">
                <h2>Acesso negado</h2>
                <p>Este usuario nao possui permissao para Orcamentos.</p>
              </section>
            )}
          />
          <Route
            path="/orcamentos/criar"
            element={canOrcamentos ? (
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
                sellerOptions={sellerOptions}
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
                canFilterCreatedAt={canFilterCreatedAt}
                canFilterSeller={canFilterSeller}
                canFilterClient={canFilterClient}
                canFilterDelivery={canFilterDelivery}
                canFilterStatus={canFilterStatus}
                canListView={canListView}
                canActionEdit={canActionEdit}
                canActionSendAnalysis={canActionSendAnalysis}
                canActionChangeStatus={canActionChangeStatus}
                canActionDelete={canActionDelete}
              />
            ) : (
              <section className="card">
                <h2>Acesso negado</h2>
                <p>Este usuario nao possui permissao para Orcamentos.</p>
              </section>
            )}
          />
          <Route
            path="/usuarios"
            element={canUsuarios ? (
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
                onResetPassword={resetUserPassword}
              />
            ) : (
              <section className="card">
                <h2>Acesso negado</h2>
                <p>Este usuario nao possui permissao para Usuarios.</p>
              </section>
            )}
          />
          <Route
            path="/permissoes"
            element={
              canPermissoes ? (
                <PermissionsPage
                  users={users}
                  currentUserRole={user?.role}
                  onUpdatePermissions={updateUserPermissions}
                  onUpdateUiPermissions={updateUserUiPermissions}
                />
              ) : (
                <section className="card">
                  <h2>Acesso negado</h2>
                  <p>Este usuario nao possui permissao para Permissoes.</p>
                </section>
              )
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
