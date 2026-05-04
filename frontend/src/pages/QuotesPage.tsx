import { useEffect, useRef, useState, type FormEvent } from "react";
import { QuoteViewerModal } from "../components/QuoteViewerModal";
import type { AttachmentType, Client, Quote, QuoteAttachment, SellerOption, UserInfo } from "../types";
import {
  ATTACHMENT_INPUT_ACCEPT,
  ATTACHMENT_SLOTS,
  type DraftFilesByType,
  statusLabelPt,
} from "../types";

type Props = {
  clients: Client[];
  quotes: Quote[];
  currentUserRole?: UserInfo["role"];
  token: string;
  showError: (message: string) => void;
  quoteNumber: string;
  quoteClientId: string;
  quoteDeliveryLocation: string;
  quotePaymentMethod: string;
  quoteOrderNotes: string;
  quoteDeliveryDeadline: string;
  editingQuoteId: string | null;
  editingQuoteNumber: string;
  editingQuoteDeliveryLocation: string;
  editingQuotePaymentMethod: string;
  editingQuoteOrderNotes: string;
  editingQuoteDeliveryDeadline: string;
  onQuoteNumberChange: (v: string) => void;
  onQuoteClientIdChange: (v: string) => void;
  onQuoteDeliveryLocationChange: (v: string) => void;
  onQuotePaymentMethodChange: (v: string) => void;
  onQuoteOrderNotesChange: (v: string) => void;
  onQuoteDeliveryDeadlineChange: (v: string) => void;
  onEditingQuoteNumberChange: (v: string) => void;
  onEditingQuoteDeliveryLocationChange: (v: string) => void;
  onEditingQuotePaymentMethodChange: (v: string) => void;
  onEditingQuoteOrderNotesChange: (v: string) => void;
  onEditingQuoteDeliveryDeadlineChange: (v: string) => void;
  onCreateQuote: (e: FormEvent) => Promise<void>;
  onBeginEditQuote: (quote: Quote) => void;
  onCancelEditQuote: () => void;
  onSaveEditQuote: (e: FormEvent) => Promise<boolean>;
  onSendAnalysis: (quote: Quote) => Promise<void>;
  onDeleteQuote: (quote: Quote) => Promise<void>;
  onApplyStatus: (quote: Quote, status: string) => Promise<void>;
  showCreatePanel: boolean;
  onToggleCreatePanel: () => void;
  workspaceSubmitting: boolean;
  onSendAnalysisById: (quoteId: string) => Promise<void>;
  filterCreatedFrom: string;
  filterCreatedTo: string;
  filterSeller: string;
  sellerOptions: SellerOption[];
  filterClientId: string;
  filterDeliveryFrom: string;
  filterDeliveryTo: string;
  filterStatus: string;
  onFilterCreatedFromChange: (v: string) => void;
  onFilterCreatedToChange: (v: string) => void;
  onFilterSellerChange: (v: string) => void;
  onFilterClientIdChange: (v: string) => void;
  onFilterDeliveryFromChange: (v: string) => void;
  onFilterDeliveryToChange: (v: string) => void;
  onFilterStatusChange: (v: string) => void;
  onApplyFilters: () => Promise<void>;
  attachmentQuoteId: string;
  quoteAttachments: QuoteAttachment[];
  draftFilesByType: DraftFilesByType;
  onAddDraftFiles: (type: AttachmentType, files: FileList | null) => void;
  onRemoveDraftFile: (type: AttachmentType, index: number) => void;
  onUploadAttachment: (type: AttachmentType, file: File, silentSuccess?: boolean) => Promise<boolean>;
  onDeleteServerAttachment: (quoteId: string, attachmentId: string) => Promise<void>;
  canFilterCreatedAt: boolean;
  canFilterSeller: boolean;
  canFilterClient: boolean;
  canFilterDelivery: boolean;
  canFilterStatus: boolean;
  canListView: boolean;
  canActionEdit: boolean;
  canActionSendAnalysis: boolean;
  canActionChangeStatus: boolean;
  canActionDelete: boolean;
};

function formatDateBR(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function statusClass(status: string) {
  if (status === "APROVADO") return "status status-green";
  if (status === "RECUSADO") return "status status-red";
  if (status === "ENVIADO_ANALISE") return "status status-orange";
  if (status === "PARADO") return "status status-yellow";
  return "status status-gray";
}

function canSendToAnalysis(quote: Quote): boolean {
  return quote.status !== "ENVIADO_ANALISE" && quote.status !== "APROVADO";
}

function representanteEditBlocked(quote: Quote): boolean {
  if (quote.status === "APROVADO") return true;
  if (quote.status === "ENVIADO_ANALISE") return true;
  return false;
}

async function openBlobPreview(token: string, fileUrl: string, onErr: (m: string) => void) {
  try {
    const r = await fetch(fileUrl, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) {
      onErr("Nao foi possivel abrir o arquivo.");
      return;
    }
    const blob = await r.blob();
    const u = URL.createObjectURL(blob);
    window.open(u, "_blank", "noopener,noreferrer");
    window.setTimeout(() => URL.revokeObjectURL(u), 120_000);
  } catch {
    onErr("Erro ao pre-visualizar o arquivo.");
  }
}

/** Botao + input escondido: evita CSS global em type=file e falhas do label em alguns browsers. */
function QuoteFilePickButton(props: {
  disabled: boolean;
  accept: string;
  multiple?: boolean;
  onFiles: (files: FileList | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const multiple = props.multiple !== false;
  return (
    <div className="file-picker-row">
      <button
        type="button"
        className="ghost file-picker-trigger"
        disabled={props.disabled}
        onClick={() => inputRef.current?.click()}
      >
        Escolher ficheiros…
      </button>
      <input
        ref={inputRef}
        type="file"
        className="file-input-hidden"
        accept={props.accept}
        multiple={multiple}
        disabled={props.disabled}
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          props.onFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}

export function QuotesPage(props: Props) {
  const editingMode = Boolean(props.editingQuoteId);
  const isRepresentante = props.currentUserRole === "REPRESENTANTE";
  const isGestorOuMaster =
    props.currentUserRole === "GESTOR" || props.currentUserRole === "MASTER";

  const [uploadingByType, setUploadingByType] = useState<Partial<Record<AttachmentType, boolean>>>({});
  const [viewerQuote, setViewerQuote] = useState<Quote | null>(null);
  const activeQuote = props.quotes.find(
    (q) => q.id === props.editingQuoteId || q.id === props.attachmentQuoteId,
  );

  const emissionDateStr = editingMode
    ? formatDateBR(activeQuote?.createdAt)
    : formatDateBR(new Date().toISOString());

  const uploadsInFlight = Object.values(uploadingByType).some(Boolean);
  const saveDisabled = props.workspaceSubmitting || uploadsInFlight;

  useEffect(() => {
    setUploadingByType({});
  }, [props.editingQuoteId]);

  const hasArteNoServidor = props.quoteAttachments.some((a) => a.attachmentType === "ARTE_ORCAMENTO");
  const hasOrcAprovNoServidor = props.quoteAttachments.some(
    (a) => a.attachmentType === "ORCAMENTO_APROVADO",
  );

  const workspaceRef = useRef<HTMLElement | null>(null);
  const workspaceOpen = props.showCreatePanel;

  useEffect(() => {
    if (!props.showCreatePanel || !workspaceRef.current) return;
    workspaceRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [props.showCreatePanel, props.editingQuoteId]);

  async function handleWorkspaceSubmit(e: FormEvent) {
    e.preventDefault();
    if (editingMode) {
      await props.onSaveEditQuote(e);
    } else {
      await props.onCreateQuote(e);
    }
  }

  return (
    <>
      <section className="card card--soft">
        <p className="card__eyebrow">Orcamentos</p>
        <h2>Filtros</h2>
        <div className="grid">
          {props.canFilterCreatedAt ? (
            <>
              <label>
                Data criacao inicio
                <input
                  type="date"
                  value={props.filterCreatedFrom}
                  onChange={(e) => props.onFilterCreatedFromChange(e.target.value)}
                />
              </label>
              <label>
                Data criacao fim
                <input
                  type="date"
                  value={props.filterCreatedTo}
                  onChange={(e) => props.onFilterCreatedToChange(e.target.value)}
                />
              </label>
            </>
          ) : null}
          {props.canFilterSeller ? (
            <label>
              Representante / vendedor
              <select value={props.filterSeller} onChange={(e) => props.onFilterSellerChange(e.target.value)}>
                <option value="">Todos</option>
                {props.sellerOptions.map((seller) => (
                  <option key={seller.id} value={seller.id}>
                    {seller.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {props.canFilterClient ? (
            <label>
              Cliente
              <select value={props.filterClientId} onChange={(e) => props.onFilterClientIdChange(e.target.value)}>
                <option value="">Todos</option>
                {props.clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {props.canFilterDelivery ? (
            <>
              <label>
                Prazo entrega inicio
                <input
                  type="date"
                  value={props.filterDeliveryFrom}
                  onChange={(e) => props.onFilterDeliveryFromChange(e.target.value)}
                />
              </label>
              <label>
                Prazo entrega fim
                <input
                  type="date"
                  value={props.filterDeliveryTo}
                  onChange={(e) => props.onFilterDeliveryToChange(e.target.value)}
                />
              </label>
            </>
          ) : null}
          {props.canFilterStatus ? (
            <label>
              Status
              <select value={props.filterStatus} onChange={(e) => props.onFilterStatusChange(e.target.value)}>
                <option value="">Todos</option>
                <option value="INICIADO">Iniciado</option>
                <option value="ENVIADO_ANALISE">Enviado para analise</option>
                <option value="RECUSADO">Reprovado</option>
                <option value="APROVADO">Aprovado</option>
              </select>
            </label>
          ) : null}
        </div>
        <div className="filters-toolbar">
          <button type="button" onClick={() => void props.onApplyFilters()}>
            Aplicar filtros
          </button>
          <button type="button" className="primary-strong" onClick={props.onToggleCreatePanel}>
            {props.showCreatePanel ? "Fechar criacao" : "Criar orcamento"}
          </button>
        </div>
      </section>

      {workspaceOpen ? (
        <section ref={workspaceRef} className="card card--soft quote-workspace">
          <div className="quote-workspace__hero">
            <div>
              <p className="card__eyebrow">{editingMode ? "Edicao" : "Novo orcamento"}</p>
              <h2 className="quote-workspace__title">
                {editingMode ? props.editingQuoteNumber || activeQuote?.quoteNumber || "Orcamento" : "Novo orcamento"}
              </h2>
              <p className="text-muted quote-workspace__meta">
                {activeQuote ? (
                  <>
                    <span className={statusClass(activeQuote.status)}>{statusLabelPt(activeQuote.status)}</span>
                    <span className="quote-workspace__dot"> · </span>
                    <span>{activeQuote.client?.name ?? "Cliente"}</span>
                  </>
                ) : (
                  <>Preencha os campos, anexe arquivos (imagem ou PDF) e salve.</>
                )}
              </p>
              {activeQuote?.status === "RECUSADO" ? (
                <div className="quote-rejection-panel">
                  <label htmlFor="quote-rejection-readonly">Motivo da reprovacao (gestor/master)</label>
                  <textarea
                    id="quote-rejection-readonly"
                    readOnly
                    rows={4}
                    className="quote-rejection-textarea"
                    value={activeQuote.rejectionReason?.trim() ? activeQuote.rejectionReason : "Motivo nao registado."}
                  />
                </div>
              ) : null}
            </div>
          </div>

          {props.showCreatePanel ? (
            <>
              <form id="quote-workspace-form" className="quote-workspace__form" onSubmit={(e) => void handleWorkspaceSubmit(e)}>
                <div className="quote-panel" style={{ marginBottom: "16px" }}>
                  <h3>Dados do orcamento</h3>
                  <p className="text-muted">Campos com * sao obrigatorios para salvar.</p>
                  <div className="quote-form-grid">
                    <label className="quote-form-field">
                      N. orcamento *
                      <input
                        required
                        value={editingMode ? props.editingQuoteNumber : props.quoteNumber}
                        onChange={(e) =>
                          editingMode
                            ? props.onEditingQuoteNumberChange(e.target.value)
                            : props.onQuoteNumberChange(e.target.value)
                        }
                      />
                    </label>
                    <label className="quote-form-field">
                      Data da emissao
                      <input type="text" value={emissionDateStr} readOnly disabled className="input-readonly" />
                    </label>
                    <label className="quote-form-field">
                      Cliente *
                      <input
                        required
                        value={props.quoteClientId}
                        onChange={(e) => props.onQuoteClientIdChange(e.target.value)}
                        placeholder="Digite o nome do cliente/contratante"
                      />
                    </label>
                    <label className="quote-form-field">
                      Local de entrega *
                      <input
                        required
                        value={editingMode ? props.editingQuoteDeliveryLocation : props.quoteDeliveryLocation}
                        onChange={(e) =>
                          editingMode
                            ? props.onEditingQuoteDeliveryLocationChange(e.target.value)
                            : props.onQuoteDeliveryLocationChange(e.target.value)
                        }
                      />
                    </label>
                    <label className="quote-form-field">
                      Forma de pagamento *
                      <input
                        required
                        value={editingMode ? props.editingQuotePaymentMethod : props.quotePaymentMethod}
                        onChange={(e) =>
                          editingMode
                            ? props.onEditingQuotePaymentMethodChange(e.target.value)
                            : props.onQuotePaymentMethodChange(e.target.value)
                        }
                      />
                    </label>
                    {isRepresentante ? (
                      <div className="quote-form-field quote-form-field--stack">
                        <label>
                          Prazo de entrega
                          <input
                            type="text"
                            readOnly
                            disabled
                            value={(() => {
                              const raw = editingMode
                                ? props.editingQuoteDeliveryDeadline
                                : props.quoteDeliveryDeadline;
                              if (!raw?.trim()) return "Definido pelo Gestor ou Master";
                              const d = new Date(raw);
                              return Number.isNaN(d.getTime()) ? raw : formatDateBR(d.toISOString());
                            })()}
                            className="input-readonly"
                          />
                        </label>
                        <p className="text-muted quote-form-field__hint">
                          Representante nao preenche prazo. Gestor/Master definem antes de enviar em analise.
                        </p>
                      </div>
                    ) : (
                      <label className="quote-form-field">
                        Prazo de entrega
                        <input
                          value={editingMode ? props.editingQuoteDeliveryDeadline : props.quoteDeliveryDeadline}
                          onChange={(e) =>
                            editingMode
                              ? props.onEditingQuoteDeliveryDeadlineChange(e.target.value)
                              : props.onQuoteDeliveryDeadlineChange(e.target.value)
                          }
                          type="datetime-local"
                        />
                      </label>
                    )}
                    <label className="quote-form-field quote-form-field--full">
                      Observacoes *
                      <textarea
                        required
                        rows={3}
                        value={editingMode ? props.editingQuoteOrderNotes : props.quoteOrderNotes}
                        onChange={(e) =>
                          editingMode
                            ? props.onEditingQuoteOrderNotesChange(e.target.value)
                            : props.onQuoteOrderNotesChange(e.target.value)
                        }
                      />
                    </label>
                  </div>
                </div>
              </form>

              <div className="quote-primary-actions">
                <div className="quote-primary-actions__main">
                  <button type="submit" form="quote-workspace-form" disabled={saveDisabled}>
                    {props.workspaceSubmitting
                      ? editingMode
                        ? "Salvando…"
                        : "Salvando…"
                      : editingMode
                        ? "Salvar"
                        : "Salvar"}
                  </button>
                  {editingMode ? (
                    <button
                      className="ghost"
                      onClick={props.onCancelEditQuote}
                      type="button"
                      disabled={props.workspaceSubmitting}
                    >
                      Cancelar
                    </button>
                  ) : null}
                </div>
                {props.attachmentQuoteId && editingMode ? (
                  <button
                    type="button"
                    className="quote-action-send"
                    disabled={saveDisabled}
                    onClick={() => void props.onSendAnalysisById(props.attachmentQuoteId)}
                  >
                    Enviar para analise
                  </button>
                ) : null}
              </div>

              {!props.attachmentQuoteId ? (
                <div className="attachment-hub quote-workspace__draft">
                  <h3>Anexos (varios por tipo — imagem ou PDF)</h3>
                  <div className="hint-panel" role="status">
                    <strong>Rascunho:</strong> escolher ficheiros aqui nao envia rede ainda. Os POST aparecem na
                    aba <strong>Rede</strong> (F12), nao no separador Console, depois de clicar em{" "}
                    <strong>Salvar</strong> (cria o orcamento e sobe os anexos).
                  </div>
                  <p className="text-muted">
                    Adicione arquivos em cada secao. Ao salvar, o orcamento e criado e os anexos sobem em sequencia.
                  </p>
                  {ATTACHMENT_SLOTS.map((slot) => {
                    const files = props.draftFilesByType[slot.type] ?? [];
                    return (
                      <div key={slot.type} className="attachment-slot">
                        <h4>{slot.title}</h4>
                        <p className="text-muted">{slot.short}</p>
                        <QuoteFilePickButton
                          disabled={props.workspaceSubmitting}
                          accept={ATTACHMENT_INPUT_ACCEPT}
                          onFiles={(list) => props.onAddDraftFiles(slot.type, list)}
                        />
                        {files.length > 0 ? (
                          <ul className="draft-file-chips">
                            {files.map((file, idx) => (
                              <li key={`${file.name}-${idx}`}>
                                <span>
                                  {file.name} · {(file.size / 1024).toFixed(1)} KB
                                </span>
                                <button
                                  type="button"
                                  className="ghost"
                                  onClick={() => props.onRemoveDraftFile(slot.type, idx)}
                                >
                                  Remover
                                </button>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-muted file-slot-preview--empty">Nenhum arquivo neste tipo.</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {props.attachmentQuoteId ? (
                <div className="quote-workspace__files">
                  <div className="quote-files-heading">
                    <h3>Anexos deste orcamento</h3>
                    <p className="text-muted">
                      Envio imediato ao escolher arquivo (cada ficheiro gera um POST; veja na aba{" "}
                      <strong>Rede</strong> do explorador). Pode pre-visualizar ou remover. Tipos: imagem ou PDF.
                    </p>
                  </div>

                  <ul className="attachment-checklist attachment-checklist--compact">
                    <li className={hasArteNoServidor ? "ok" : "no"}>
                      {hasArteNoServidor ? "✓" : "○"} Arte do orcamento
                    </li>
                    <li className={hasOrcAprovNoServidor ? "ok" : "no"}>
                      {hasOrcAprovNoServidor ? "✓" : "○"} Orcamento aprovado
                    </li>
                  </ul>

                  <div className="attachment-slots-grid">
                    {ATTACHMENT_SLOTS.map((slot) => {
                      const uploading = uploadingByType[slot.type];
                      const noServidor = props.quoteAttachments.filter((a) => a.attachmentType === slot.type);
                      const fileBusy = !!uploading || props.workspaceSubmitting;
                      return (
                        <div key={slot.type} className="attachment-slot">
                          <h4>{slot.title}</h4>
                          <p className="text-muted">{slot.short}</p>
                          <QuoteFilePickButton
                            disabled={fileBusy}
                            accept={ATTACHMENT_INPUT_ACCEPT}
                            onFiles={(list) => {
                              if (!list?.length) return;
                              void (async () => {
                                setUploadingByType((prev) => ({ ...prev, [slot.type]: true }));
                                try {
                                  for (const f of Array.from(list)) {
                                    const ok = await props.onUploadAttachment(slot.type, f, true);
                                    if (!ok) break;
                                  }
                                } finally {
                                  setUploadingByType((prev) => {
                                    const next = { ...prev };
                                    delete next[slot.type];
                                    return next;
                                  });
                                }
                              })();
                            }}
                          />
                          {uploading ? <p className="text-muted">Enviando…</p> : null}
                          {noServidor.length > 0 ? (
                            <ul className="attachment-server-list">
                              {noServidor.map((a) => (
                                <li key={a.id}>
                                  <div>
                                    <strong>{a.fileName}</strong>
                                    <span className="text-muted"> · {a.mimeType}</span>
                                  </div>
                                  <div className="attachment-preview-row">
                                    {a.fileUrl ? (
                                      <>
                                        <button
                                          type="button"
                                          className="ghost"
                                          onClick={() =>
                                            void openBlobPreview(props.token, a.fileUrl!, props.showError)
                                          }
                                        >
                                          Pre-visualizar
                                        </button>
                                        <button
                                          type="button"
                                          className="ghost danger-text"
                                          onClick={() =>
                                            void props.onDeleteServerAttachment(props.attachmentQuoteId, a.id)
                                          }
                                        >
                                          Excluir arquivo
                                        </button>
                                      </>
                                    ) : null}
                                  </div>
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </section>
      ) : null}

      {!workspaceOpen && props.canListView ? (
        <section className="card card--soft">
          <p className="card__eyebrow">Lista</p>
          <h2>Orcamentos ({props.quotes.length})</h2>
          <div style={{ overflowX: "auto" }}>
            <table className="quote-table">
            <thead>
              <tr>
                <th>N.</th>
                <th>Emissao</th>
                <th>Cliente</th>
                <th>Status</th>
                <th>Vendedor</th>
                <th>Acoes</th>
              </tr>
            </thead>
            <tbody>
              {props.quotes.map((quote) => {
                const editBlocked =
                  props.currentUserRole === "REPRESENTANTE" && representanteEditBlocked(quote);
                const sendOk = canSendToAnalysis(quote);
                return (
                  <tr key={quote.id} className={quote.id === props.editingQuoteId ? "quote-row--active" : undefined}>
                    <td>
                      <strong>{quote.quoteNumber}</strong>
                    </td>
                    <td>{formatDateBR(quote.createdAt)}</td>
                    <td>{quote.client?.name}</td>
                    <td>
                      <div>
                        <span className={statusClass(quote.status)}>{statusLabelPt(quote.status)}</span>
                      </div>
                      {quote.status === "RECUSADO" ? (
                        <div className="quote-rejection-cell">
                          <span className="quote-rejection-label">Motivo da reprovacao</span>
                          <textarea
                            readOnly
                            rows={3}
                            className="quote-rejection-textarea quote-rejection-textarea--compact"
                            value={
                              quote.rejectionReason?.trim() ? quote.rejectionReason : "Motivo nao registado."
                            }
                          />
                        </div>
                      ) : null}
                    </td>
                    <td>{quote.seller?.name ?? "—"}</td>
                    <td>
                      <div className="quote-table__actions">
                        {isGestorOuMaster ? (
                          <button type="button" className="ghost" onClick={() => setViewerQuote(quote)}>
                            Visualizar
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => props.onBeginEditQuote(quote)}
                          disabled={editBlocked || !props.canActionEdit}
                          title={
                            !props.canActionEdit
                              ? "Sem permissao para editar."
                              : editBlocked
                              ? quote.status === "ENVIADO_ANALISE"
                                ? "Em analise — aguarde ou aguarde reprovacao para editar."
                                : "Aprovado — representante nao edita."
                              : ""
                          }
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          disabled={!sendOk || !props.canActionSendAnalysis}
                          title={
                            !props.canActionSendAnalysis
                              ? "Sem permissao para enviar para analise."
                              : !sendOk
                              ? "Ja enviado ou aprovado."
                              : "Exige campos e anexos obrigatorios (Gestor/Master: prazo de entrega)."
                          }
                          onClick={() => void props.onSendAnalysis(quote)}
                        >
                          Enviar analise
                        </button>
                        {isGestorOuMaster && props.canActionChangeStatus ? (
                          <select
                            aria-label="Alterar status da analise"
                            onChange={(e) => {
                              const v = e.target.value;
                              e.target.value = "";
                              if (v) void props.onApplyStatus(quote, v);
                            }}
                            defaultValue=""
                          >
                            <option value="" disabled>
                              Status analise…
                            </option>
                            {quote.status === "ENVIADO_ANALISE" ? (
                              <>
                                <option value="APROVADO">Aprovar</option>
                                <option value="RECUSADO">Reprovar</option>
                              </>
                            ) : (
                              <>
                                <option value="INICIADO">Iniciado</option>
                                <option value="PARADO">Parado</option>
                                <option value="ENVIADO_ANALISE">Enviado para analise</option>
                                <option value="RECUSADO">Reprovado</option>
                                <option value="APROVADO">Aprovado</option>
                              </>
                            )}
                          </select>
                        ) : null}
                        {isGestorOuMaster && props.canActionDelete ? (
                          <button className="danger" type="button" onClick={() => void props.onDeleteQuote(quote)}>
                            Excluir
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {!workspaceOpen && !props.canListView ? (
        <section className="card">
          <h2>Lista de orcamentos</h2>
          <p>Este usuario nao possui permissao para visualizar a listagem.</p>
        </section>
      ) : null}

      {viewerQuote ? (
        <QuoteViewerModal
          quote={viewerQuote}
          token={props.token}
          onClose={() => setViewerQuote(null)}
          showError={props.showError}
        />
      ) : null}
    </>
  );
}
