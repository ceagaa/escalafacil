import CopyButton from "./CopyButton";

interface ShareActionsProps {
  /** URL pública compartilhada (cadastro, escala, link do dia etc.). */
  url: string;
  /** Texto que acompanha o link no WhatsApp. */
  message: string;
  copyLabel?: string;
  whatsappLabel?: string;
  className?: string;
  /** Rótulo acessível mais específico, ex.: "Compartilhar link da escala". */
  shareLabel?: string;
  /**
   * "row" (padrão): flex horizontal com wrap — cabe em qualquer largura.
   * "grid": duas colunas de largura igual, como no card de referência.
   */
  variant?: "row" | "grid";
}

/**
 * Par padronizado de ações de compartilhamento: copiar link com feedback e
 * abrir o WhatsApp com a mensagem pronta. Usado no Resumo e em Configurações.
 */
export default function ShareActions({
  url,
  message,
  copyLabel = "Copiar link",
  whatsappLabel = "WhatsApp",
  className = "",
  shareLabel,
  variant = "row",
}: ShareActionsProps) {
  const whatsappHref = url
    ? `https://wa.me/?text=${encodeURIComponent(`${message}\n${url}`)}`
    : "";

  const layoutClass =
    variant === "grid" ? "grid grid-cols-2 gap-2" : "flex flex-wrap items-center gap-2";

  return (
    <div className={`${layoutClass} ${className}`}>
      <CopyButton
        value={url}
        label={copyLabel}
        ariaLabel={shareLabel ? `Copiar ${shareLabel}` : copyLabel}
        className="ef-btn ef-btn-44 ef-btn-secondary"
      />
      {whatsappHref && (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={shareLabel ? `Compartilhar ${shareLabel} no WhatsApp` : "Compartilhar no WhatsApp"}
          className="ef-btn ef-btn-44 ef-btn-success"
        >
          <i className="fi fi-brands-whatsapp text-sm" aria-hidden="true" />
          {whatsappLabel}
        </a>
      )}
    </div>
  );
}
