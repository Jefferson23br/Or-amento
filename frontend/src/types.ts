export type MenuPermission =
  | "DASHBOARD"
  | "ORCAMENTOS"
  | "USUARIOS"
  | "PERMISSOES"
  | "PERFIL";

export const MENU_PERMISSION_OPTIONS: { key: MenuPermission; label: string }[] = [
  { key: "DASHBOARD", label: "Dashboard" },
  { key: "ORCAMENTOS", label: "Orcamentos" },
  { key: "USUARIOS", label: "Usuarios" },
  { key: "PERMISSOES", label: "Permissoes" },
  { key: "PERFIL", label: "Perfil" },
];

export type UiPermission =
  | "DASHBOARD_VIEW"
  | "ORCAMENTOS_FILTER_CREATED_AT"
  | "ORCAMENTOS_FILTER_SELLER"
  | "ORCAMENTOS_FILTER_CLIENT"
  | "ORCAMENTOS_FILTER_DELIVERY_DEADLINE"
  | "ORCAMENTOS_FILTER_STATUS"
  | "ORCAMENTOS_LIST_VIEW"
  | "ORCAMENTOS_ACTION_EDIT"
  | "ORCAMENTOS_ACTION_SEND_ANALYSIS"
  | "ORCAMENTOS_ACTION_CHANGE_STATUS"
  | "ORCAMENTOS_ACTION_DELETE";

export const UI_PERMISSION_OPTIONS: { key: UiPermission; label: string }[] = [
  { key: "DASHBOARD_VIEW", label: "Dashboard: visualizar painel" },
  { key: "ORCAMENTOS_FILTER_CREATED_AT", label: "Orcamentos: filtro data de criacao" },
  { key: "ORCAMENTOS_FILTER_SELLER", label: "Orcamentos: filtro representante" },
  { key: "ORCAMENTOS_FILTER_CLIENT", label: "Orcamentos: filtro cliente" },
  { key: "ORCAMENTOS_FILTER_DELIVERY_DEADLINE", label: "Orcamentos: filtro prazo de entrega" },
  { key: "ORCAMENTOS_FILTER_STATUS", label: "Orcamentos: filtro status" },
  { key: "ORCAMENTOS_LIST_VIEW", label: "Orcamentos: visualizar lista" },
  { key: "ORCAMENTOS_ACTION_EDIT", label: "Orcamentos: editar" },
  { key: "ORCAMENTOS_ACTION_SEND_ANALYSIS", label: "Orcamentos: enviar para analise" },
  { key: "ORCAMENTOS_ACTION_CHANGE_STATUS", label: "Orcamentos: alterar status (gestao)" },
  { key: "ORCAMENTOS_ACTION_DELETE", label: "Orcamentos: excluir" },
];

export type UserInfo = {
  id: string;
  name: string;
  email: string;
  role: "MASTER" | "GESTOR" | "REPRESENTANTE";
  menuPermissions?: MenuPermission[];
  uiPermissions?: UiPermission[];
  active?: boolean;
};

export type SellerOption = {
  id: string;
  name: string;
  email?: string;
};

export type Client = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  document?: string;
};

export type Quote = {
  id: string;
  quoteNumber: string;
  status: string;
  createdAt?: string;
  deliveryLocation?: string;
  paymentMethod?: string;
  orderNotes?: string;
  deliveryDeadline?: string;
  /** Preenchido quando status e RECUSADO (ultima reprovacao no historico). */
  rejectionReason?: string | null;
  sellerUserId?: string;
  seller?: { id: string; name: string };
  client: { name: string };
  clientId?: string;
};

export type AttachmentType =
  | "ORCAMENTO_APROVADO"
  | "COMPROVANTE"
  | "ARTE_ORCAMENTO"
  | "ARQUIVO_GERAL";

export type QuoteAttachment = {
  id: string;
  quoteId: string;
  attachmentType: AttachmentType;
  fileName: string;
  mimeType: string;
  sizeBytes: string;
  storagePath: string;
  /** URL GET na API (requer Authorization Bearer). */
  fileUrl?: string;
  uploadedAt: string;
};

/** Rascunho: varios arquivos por tipo (imagens ou PDF). */
export type DraftFilesByType = Partial<Record<AttachmentType, File[]>>;

/** Aceite em inputs de arquivo: imagens e PDF. */
export const ATTACHMENT_INPUT_ACCEPT = "image/*,.pdf,application/pdf";

export const ATTACHMENT_SLOTS: { type: AttachmentType; title: string; short: string }[] = [
  {
    type: "ARTE_ORCAMENTO",
    title: "Arte do orcamento",
    short: "Obrigatorio para enviar em analise. Pode enviar varios (imagem ou PDF).",
  },
  {
    type: "COMPROVANTE",
    title: "Comprovante",
    short: "Opcional. Varias imagens ou PDFs.",
  },
  {
    type: "ORCAMENTO_APROVADO",
    title: "Orcamento aprovado",
    short: "Obrigatorio para enviar em analise. Varias imagens ou PDFs.",
  },
  {
    type: "ARQUIVO_GERAL",
    title: "Outros arquivos",
    short: "Opcional. Documentos extras (imagem ou PDF).",
  },
];

export function statusLabelPt(status: string): string {
  switch (status) {
    case "INICIADO":
      return "Iniciado";
    case "ENVIADO_ANALISE":
      return "Enviado para analise";
    case "RECUSADO":
      return "Reprovado";
    case "APROVADO":
      return "Aprovado";
    case "PARADO":
      return "Parado";
    default:
      return status;
  }
}
