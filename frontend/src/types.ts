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
  uploadedAt: string;
};

export type QuoteAttachmentDraft = {
  attachmentType: AttachmentType;
  fileName: string;
  mimeType: string;
  sizeBytes: string;
  storagePath: string;
};
