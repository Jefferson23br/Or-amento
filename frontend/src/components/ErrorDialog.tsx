type Props = {
  message: string | null;
  onClose: () => void;
  title?: string;
};

export function ErrorDialog({ message, onClose, title = "Erro" }: Props) {
  if (!message) return null;
  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="error-dialog-title"
      onClick={onClose}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <h2 id="error-dialog-title" className="modal-box__title">
          {title}
        </h2>
        <p className="modal-box__body">{message}</p>
        <button type="button" className="modal-box__btn" onClick={onClose}>
          Fechar
        </button>
      </div>
    </div>
  );
}
