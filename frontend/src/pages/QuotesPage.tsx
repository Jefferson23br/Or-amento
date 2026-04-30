import type { FormEvent } from "react";
import type {
  AttachmentType,
  Client,
  Quote,
  QuoteAttachment,
  QuoteAttachmentDraft,
  UserInfo,
} from "../types";

type Props = {
  clients: Client[];
  quotes: Quote[];
  currentUserRole?: UserInfo["role"];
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
  onSaveEditQuote: (e: FormEvent) => Promise<void>;
  onSendAnalysis: (quote: Quote) => Promise<void>;
  onDeleteQuote: (quote: Quote) => Promise<void>;
  onApplyStatus: (quote: Quote, status: string) => Promise<void>;
  showCreatePanel: boolean;
  onToggleCreatePanel: () => void;
  onSendAnalysisById: (quoteId: string) => Promise<void>;
  filterCreatedFrom: string;
  filterCreatedTo: string;
  filterSeller: string;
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
  attachmentType: AttachmentType;
  attachmentFileName: string;
  attachmentMimeType: string;
  attachmentSizeBytes: string;
  attachmentStoragePath: string;
  quoteAttachments: QuoteAttachment[];
  draftAttachments: QuoteAttachmentDraft[];
  onAttachmentQuoteIdChange: (v: string) => void;
  onAttachmentTypeChange: (v: AttachmentType) => void;
  onAttachmentFileNameChange: (v: string) => void;
  onAttachmentMimeTypeChange: (v: string) => void;
  onAttachmentSizeBytesChange: (v: string) => void;
  onAttachmentStoragePathChange: (v: string) => void;
  onCreateAttachment: (e: FormEvent) => Promise<void>;
  onRemoveDraftAttachment: (index: number) => void;
  createBudgetFileName: string;
  createBudgetPath: string;
  createArteFileName: string;
  createArtePath: string;
  createProofFileName: string;
  createProofPath: string;
  createGeneralFileName: string;
  createGeneralPath: string;
  onCreateBudgetFileNameChange: (v: string) => void;
  onCreateBudgetPathChange: (v: string) => void;
  onCreateArteFileNameChange: (v: string) => void;
  onCreateArtePathChange: (v: string) => void;
  onCreateProofFileNameChange: (v: string) => void;
  onCreateProofPathChange: (v: string) => void;
  onCreateGeneralFileNameChange: (v: string) => void;
  onCreateGeneralPathChange: (v: string) => void;
  onAddDraftAttachment: (type: AttachmentType, fileName: string, storagePath: string) => void;
};

function statusClass(status: string) {
  if (status === "APROVADO") return "status status-green";
  if (status === "RECUSADO") return "status status-red";
  if (status === "ENVIADO_ANALISE") return "status status-orange";
  if (status === "PARADO") return "status status-yellow";
  return "status status-gray";
}

export function QuotesPage(props: Props) {
  const editingMode = Boolean(props.editingQuoteId);

  return (
    <>
      <section className="card">
        <h2>Filtros</h2>
        <div className="grid">
          <label>
            Data criacao inicio
            <input type="date" value={props.filterCreatedFrom} onChange={(e) => props.onFilterCreatedFromChange(e.target.value)} />
          </label>
          <label>
            Data criacao fim
            <input type="date" value={props.filterCreatedTo} onChange={(e) => props.onFilterCreatedToChange(e.target.value)} />
          </label>
          <label>
            Representante/Vendedor (ID)
            <input value={props.filterSeller} onChange={(e) => props.onFilterSellerChange(e.target.value)} />
          </label>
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
          <label>
            Entrega inicio
            <input type="date" value={props.filterDeliveryFrom} onChange={(e) => props.onFilterDeliveryFromChange(e.target.value)} />
          </label>
          <label>
            Entrega fim
            <input type="date" value={props.filterDeliveryTo} onChange={(e) => props.onFilterDeliveryToChange(e.target.value)} />
          </label>
          <label>
            Status
            <select value={props.filterStatus} onChange={(e) => props.onFilterStatusChange(e.target.value)}>
              <option value="">Todos</option>
              <option value="INICIADO">INICIADO</option>
              <option value="PARADO">PARADO</option>
              <option value="ENVIADO_ANALISE">ENVIADO_ANALISE</option>
              <option value="RECUSADO">RECUSADO</option>
              <option value="APROVADO">APROVADO</option>
            </select>
          </label>
        </div>
        <div className="row">
          <button type="button" onClick={() => void props.onApplyFilters()}>
            Aplicar filtros
          </button>
          <button type="button" className="ghost" onClick={props.onToggleCreatePanel}>
            {props.showCreatePanel ? "Fechar novo orcamento" : "Criar novo orcamento"}
          </button>
        </div>
      </section>

      {props.showCreatePanel ? (
        <section className="card">
          <h2>{editingMode ? "Editar orcamento" : "Novo orcamento"}</h2>
          <form
            className="grid"
            onSubmit={(e) => (editingMode ? props.onSaveEditQuote(e) : props.onCreateQuote(e))}
          >
            <label>
              N. Orcamento
              <input
                value={editingMode ? props.editingQuoteNumber : props.quoteNumber}
                onChange={(e) =>
                  editingMode
                    ? props.onEditingQuoteNumberChange(e.target.value)
                    : props.onQuoteNumberChange(e.target.value)
                }
                required
              />
            </label>
            <label>
              Cliente
              <select
                value={props.quoteClientId}
                onChange={(e) => props.onQuoteClientIdChange(e.target.value)}
                required
                disabled={editingMode}
              >
                <option value="">Selecione</option>
                {props.clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Local da entrega
              <input
                value={editingMode ? props.editingQuoteDeliveryLocation : props.quoteDeliveryLocation}
                onChange={(e) =>
                  editingMode
                    ? props.onEditingQuoteDeliveryLocationChange(e.target.value)
                    : props.onQuoteDeliveryLocationChange(e.target.value)
                }
                required
              />
            </label>
            <label>
              Forma de pagamento
              <input
                value={editingMode ? props.editingQuotePaymentMethod : props.quotePaymentMethod}
                onChange={(e) =>
                  editingMode
                    ? props.onEditingQuotePaymentMethodChange(e.target.value)
                    : props.onQuotePaymentMethodChange(e.target.value)
                }
                required
              />
            </label>
            <label>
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
            <label>
              Observacao
              <textarea
                rows={5}
                value={editingMode ? props.editingQuoteOrderNotes : props.quoteOrderNotes}
                onChange={(e) =>
                  editingMode
                    ? props.onEditingQuoteOrderNotesChange(e.target.value)
                    : props.onQuoteOrderNotesChange(e.target.value)
                }
                required
              />
            </label>
            <button type="submit">{editingMode ? "Salvar alteracoes" : "Salvar rascunho"}</button>
            {editingMode ? (
              <button className="ghost" onClick={props.onCancelEditQuote} type="button">
                Cancelar edicao
              </button>
            ) : null}
          </form>
          <h3>Central de arquivos (dentro do orcamento)</h3>
          {props.attachmentQuoteId ? (
            <>
              <p className="muted">Orcamento selecionado para anexos: {props.attachmentQuoteId}</p>
              <div className="row">
                <button type="button" onClick={() => void props.onSendAnalysisById(props.attachmentQuoteId)}>
                  Enviar para Analise
                </button>
              </div>
              <form className="grid" onSubmit={props.onCreateAttachment}>
                <label>
                  Tipo
                  <select value={props.attachmentType} onChange={(e) => props.onAttachmentTypeChange(e.target.value as AttachmentType)}>
                    <option value="ARTE_ORCAMENTO">ARTE_ORCAMENTO</option>
                    <option value="ORCAMENTO_APROVADO">ORCAMENTO_APROVADO</option>
                    <option value="COMPROVANTE">COMPROVANTE</option>
                    <option value="ARQUIVO_GERAL">ARQUIVO_GERAL</option>
                  </select>
                </label>
                <label>
                  Nome do arquivo
                  <input value={props.attachmentFileName} onChange={(e) => props.onAttachmentFileNameChange(e.target.value)} required />
                </label>
                <label>
                  MIME type
                  <input value={props.attachmentMimeType} onChange={(e) => props.onAttachmentMimeTypeChange(e.target.value)} required />
                </label>
                <label>
                  Tamanho (bytes)
                  <input value={props.attachmentSizeBytes} onChange={(e) => props.onAttachmentSizeBytesChange(e.target.value)} required />
                </label>
                <label>
                  Caminho no storage
                  <input value={props.attachmentStoragePath} onChange={(e) => props.onAttachmentStoragePathChange(e.target.value)} required />
                </label>
                <button type="submit">Anexar</button>
              </form>
              <ul className="list">
                {props.quoteAttachments.map((item) => (
                  <li key={item.id}>
                    <strong>{item.attachmentType}</strong>
                    <span>
                      {item.fileName} ({item.mimeType})
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <p className="muted">Adicione arquivos no rascunho. Eles serao enviados ao salvar o orcamento.</p>
              <div className="grid">
                <label>
                  Anexo do Orcamento (obrigatorio)
                  <input
                    value={props.createBudgetFileName}
                    onChange={(e) => props.onCreateBudgetFileNameChange(e.target.value)}
                    placeholder="nome arquivo"
                  />
                </label>
                <label>
                  Caminho
                  <input
                    value={props.createBudgetPath}
                    onChange={(e) => props.onCreateBudgetPathChange(e.target.value)}
                    placeholder="/storage/.../orcamento.pdf"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    props.onAddDraftAttachment("ORCAMENTO_APROVADO", props.createBudgetFileName, props.createBudgetPath)
                  }
                >
                  Adicionar Anexo do Orcamento
                </button>

                <label>
                  Arte do Orcamento (obrigatorio)
                  <input
                    value={props.createArteFileName}
                    onChange={(e) => props.onCreateArteFileNameChange(e.target.value)}
                    placeholder="nome arquivo"
                  />
                </label>
                <label>
                  Caminho
                  <input
                    value={props.createArtePath}
                    onChange={(e) => props.onCreateArtePathChange(e.target.value)}
                    placeholder="/storage/.../arte.pdf"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    props.onAddDraftAttachment("ARTE_ORCAMENTO", props.createArteFileName, props.createArtePath)
                  }
                >
                  Adicionar Arte
                </button>

                <label>
                  Anexo de Comprovante (nao obrigatorio)
                  <input
                    value={props.createProofFileName}
                    onChange={(e) => props.onCreateProofFileNameChange(e.target.value)}
                    placeholder="nome arquivo"
                  />
                </label>
                <label>
                  Caminho
                  <input
                    value={props.createProofPath}
                    onChange={(e) => props.onCreateProofPathChange(e.target.value)}
                    placeholder="/storage/.../comprovante.pdf"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    props.onAddDraftAttachment("COMPROVANTE", props.createProofFileName, props.createProofPath)
                  }
                >
                  Adicionar Comprovante
                </button>

                <label>
                  Arquivos em Geral (nao obrigatorio)
                  <input
                    value={props.createGeneralFileName}
                    onChange={(e) => props.onCreateGeneralFileNameChange(e.target.value)}
                    placeholder="nome arquivo"
                  />
                </label>
                <label>
                  Caminho
                  <input
                    value={props.createGeneralPath}
                    onChange={(e) => props.onCreateGeneralPathChange(e.target.value)}
                    placeholder="/storage/.../geral.pdf"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    props.onAddDraftAttachment("ARQUIVO_GERAL", props.createGeneralFileName, props.createGeneralPath)
                  }
                >
                  Adicionar Arquivo Geral
                </button>
              </div>
              <ul className="list">
                {props.draftAttachments.map((item, index) => (
                  <li key={`${item.fileName}-${index}`}>
                    <strong>{item.attachmentType}</strong>
                    <span>{item.fileName}</span>
                    <button className="danger" onClick={() => props.onRemoveDraftAttachment(index)} type="button">
                      Remover
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      ) : null}

      <section className="card">
        <h2>Orcamentos ({props.quotes.length})</h2>
        <ul className="list">
          {props.quotes.map((quote) => (
            <li key={quote.id}>
              <div>
                <strong>{quote.quoteNumber}</strong>
                <span>
                  {quote.client?.name} - <span className={statusClass(quote.status)}>{quote.status}</span> -{" "}
                  {quote.seller?.name ?? "sem vendedor"}
                </span>
              </div>
              <div className="row">
                <button onClick={() => props.onBeginEditQuote(quote)} type="button">
                  Editar
                </button>
                <button onClick={() => void props.onSendAnalysis(quote)} type="button">
                  Enviar analise
                </button>
                {props.currentUserRole !== "REPRESENTANTE" ? (
                  <select onChange={(e) => void props.onApplyStatus(quote, e.target.value)} defaultValue="">
                    <option value="" disabled>
                      Alterar status
                    </option>
                    <option value="INICIADO">INICIADO</option>
                    <option value="PARADO">PARADO</option>
                    <option value="ENVIADO_ANALISE">ENVIADO_ANALISE</option>
                    <option value="RECUSADO">RECUSADO</option>
                    <option value="APROVADO">APROVADO</option>
                  </select>
                ) : null}
                <button className="danger" onClick={() => void props.onDeleteQuote(quote)} type="button">
                  Excluir
                </button>
                <button className="ghost" onClick={() => props.onAttachmentQuoteIdChange(quote.id)} type="button">
                  Anexos
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
