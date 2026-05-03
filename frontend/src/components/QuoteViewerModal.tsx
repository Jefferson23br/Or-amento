import { useEffect, useRef, useState } from "react";
import type { Quote, QuoteAttachment } from "../types";
import { API_URL, authHeadersBearer } from "../lib/api";
import { ATTACHMENT_SLOTS, statusLabelPt } from "../types";

type Props = {
  quote: Quote;
  token: string;
  onClose: () => void;
  showError: (message: string) => void;
};

type ResolvedAttachment = {
  attachment: QuoteAttachment;
  objectUrl: string | null;
  loadError?: string;
};

function formatDateBR(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatDateTimeBR(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function slotTitle(type: string): string {
  return ATTACHMENT_SLOTS.find((s) => s.type === type)?.title ?? type;
}

function isPdfMime(mime: string): boolean {
  return (mime || "").toLowerCase().includes("pdf");
}

function isImageMime(mime: string): boolean {
  return (mime || "").toLowerCase().startsWith("image/");
}

export function QuoteViewerModal({ quote, token, onClose, showError }: Props) {
  const [loading, setLoading] = useState(true);
  const [resolved, setResolved] = useState<ResolvedAttachment[]>([]);
  const blobUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const headers = authHeadersBearer(token);
    let cancelled = false;

    const revokeBlobs = () => {
      blobUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      blobUrlsRef.current = [];
    };

    revokeBlobs();
    setResolved([]);
    setLoading(true);

    (async () => {
      try {
        const res = await fetch(`${API_URL}/quotes/${quote.id}/attachments`, { headers, cache: "no-store" });
        if (!res.ok) {
          const msg = (await res.json().catch(() => ({}))) as { message?: string };
          if (!cancelled) {
            showError(msg.message ?? "Nao foi possivel carregar anexos.");
            setLoading(false);
          }
          return;
        }
        const list = (await res.json()) as QuoteAttachment[];
        if (cancelled) return;

        const next: ResolvedAttachment[] = [];
        const newBlobs: string[] = [];

        for (const att of list) {
          if (!att.fileUrl) {
            next.push({ attachment: att, objectUrl: null, loadError: "Sem URL de ficheiro." });
            continue;
          }
          try {
            const fr = await fetch(att.fileUrl, { headers, cache: "no-store" });
            if (!fr.ok) {
              next.push({
                attachment: att,
                objectUrl: null,
                loadError: `Falha ao obter ficheiro (${fr.status}).`,
              });
              continue;
            }
            const blob = await fr.blob();
            const objectUrl = URL.createObjectURL(blob);
            newBlobs.push(objectUrl);
            next.push({ attachment: att, objectUrl });
          } catch {
            next.push({ attachment: att, objectUrl: null, loadError: "Erro de rede ao carregar ficheiro." });
          }
        }

        if (cancelled) {
          newBlobs.forEach((u) => URL.revokeObjectURL(u));
          return;
        }

        blobUrlsRef.current = newBlobs;
        setResolved(next);
        setLoading(false);
      } catch {
        if (!cancelled) {
          showError("Erro ao carregar anexos.");
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      revokeBlobs();
    };
  }, [quote.id, token, showError]);

  const handlePrint = () => {
    window.print();
  };

  const openInTab = (url: string) => {
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div
      className="quote-viewer-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quote-viewer-title"
      onClick={onClose}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="quote-viewer-sheet" id="quote-viewer-print-root" onClick={(e) => e.stopPropagation()}>
        <div className="quote-viewer-toolbar no-print">
          <h2 id="quote-viewer-title" className="quote-viewer-title">
            Orçamento {quote.quoteNumber}
          </h2>
          <div className="quote-viewer-toolbar__btns">
            <button type="button" className="ghost" onClick={handlePrint}>
              Imprimir
            </button>
            <button type="button" className="modal-box__btn" onClick={onClose}>
              Fechar
            </button>
          </div>
        </div>

        <p className="quote-viewer-print-hint no-print text-muted">
          Impressão: use o botão Imprimir. Se um PDF sair em branco na pré-visualização, use «Abrir em separado» no
          anexo e imprima a partir do leitor de PDF.
        </p>

        <div className="quote-viewer-body">
          <section className="quote-viewer-section">
            <h3>Dados do orçamento</h3>
            <dl className="quote-viewer-dl">
              <div>
                <dt>Número</dt>
                <dd>{quote.quoteNumber}</dd>
              </div>
              <div>
                <dt>Cliente</dt>
                <dd>{quote.client?.name ?? "—"}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{statusLabelPt(quote.status)}</dd>
              </div>
              {quote.status === "RECUSADO" ? (
                <div className="quote-viewer-dl--full">
                  <dt>Motivo da reprovacao</dt>
                  <dd className="quote-viewer-rejection">{quote.rejectionReason?.trim() || "Motivo nao registado."}</dd>
                </div>
              ) : null}
              <div>
                <dt>Emissão</dt>
                <dd>{formatDateBR(quote.createdAt)}</dd>
              </div>
              <div>
                <dt>Vendedor</dt>
                <dd>{quote.seller?.name ?? "—"}</dd>
              </div>
              <div>
                <dt>Local de entrega</dt>
                <dd>{quote.deliveryLocation?.trim() ? quote.deliveryLocation : "—"}</dd>
              </div>
              <div>
                <dt>Forma de pagamento</dt>
                <dd>{quote.paymentMethod?.trim() ? quote.paymentMethod : "—"}</dd>
              </div>
              <div>
                <dt>Prazo de entrega</dt>
                <dd>{formatDateTimeBR(quote.deliveryDeadline)}</dd>
              </div>
              <div className="quote-viewer-dl--full">
                <dt>Observações</dt>
                <dd>{quote.orderNotes?.trim() ? quote.orderNotes : "—"}</dd>
              </div>
            </dl>
          </section>

          <section className="quote-viewer-section">
            <h3>Anexos</h3>
            {loading ? <p className="text-muted">A carregar ficheiros…</p> : null}
            {!loading && resolved.length === 0 ? <p className="text-muted">Sem anexos neste orçamento.</p> : null}
            {!loading &&
              ATTACHMENT_SLOTS.map((slot) => {
                const items = resolved.filter((r) => r.attachment.attachmentType === slot.type);
                if (!items.length) return null;
                return (
                  <div key={slot.type} className="quote-viewer-attach-group">
                    <h4>{slot.title}</h4>
                    {items.map(({ attachment: a, objectUrl, loadError }) => (
                      <div key={a.id} className="quote-viewer-attach-card">
                        <div className="quote-viewer-attach-meta">
                          <strong>{a.fileName}</strong>
                          <span className="text-muted">
                            {" "}
                            · {a.mimeType} · {formatDateBR(a.uploadedAt)}
                          </span>
                          {objectUrl && isPdfMime(a.mimeType) ? (
                            <button
                              type="button"
                              className="ghost no-print quote-viewer-open-tab"
                              onClick={() => openInTab(objectUrl)}
                            >
                              Abrir em separado
                            </button>
                          ) : null}
                        </div>
                        {loadError ? <p className="text-muted">{loadError}</p> : null}
                        {objectUrl && isImageMime(a.mimeType) ? (
                          <div className="quote-viewer-media">
                            <img src={objectUrl} alt={a.fileName} className="quote-viewer-img" />
                          </div>
                        ) : null}
                        {objectUrl && isPdfMime(a.mimeType) ? (
                          <div className="quote-viewer-media">
                            <iframe title={a.fileName} src={objectUrl} className="quote-viewer-pdf" />
                          </div>
                        ) : null}
                        {objectUrl && !isImageMime(a.mimeType) && !isPdfMime(a.mimeType) ? (
                          <p className="text-muted">Pré-visualização não disponível para este tipo.</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                );
              })}
            {!loading &&
            resolved.some((r) => !ATTACHMENT_SLOTS.some((s) => s.type === r.attachment.attachmentType)) ? (
              <div className="quote-viewer-attach-group">
                <h4>Outros</h4>
                {resolved
                  .filter((r) => !ATTACHMENT_SLOTS.some((s) => s.type === r.attachment.attachmentType))
                  .map(({ attachment: a, objectUrl, loadError }) => (
                    <div key={a.id} className="quote-viewer-attach-card">
                      <div className="quote-viewer-attach-meta">
                        <strong>{slotTitle(a.attachmentType)}</strong> — {a.fileName}
                        {objectUrl && isPdfMime(a.mimeType) ? (
                          <button
                            type="button"
                            className="ghost no-print quote-viewer-open-tab"
                            onClick={() => openInTab(objectUrl!)}
                          >
                            Abrir em separado
                          </button>
                        ) : null}
                      </div>
                      {loadError ? <p className="text-muted">{loadError}</p> : null}
                      {objectUrl && isImageMime(a.mimeType) ? (
                        <div className="quote-viewer-media">
                          <img src={objectUrl} alt={a.fileName} className="quote-viewer-img" />
                        </div>
                      ) : null}
                      {objectUrl && isPdfMime(a.mimeType) ? (
                        <div className="quote-viewer-media">
                          <iframe title={a.fileName} src={objectUrl} className="quote-viewer-pdf" />
                        </div>
                      ) : null}
                    </div>
                  ))}
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
