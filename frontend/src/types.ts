export type UserInfo = {
  id: string;
  name: string;
  email: string;
  role: "MASTER" | "GESTOR" | "REPRESENTANTE";
  active?: boolean;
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
