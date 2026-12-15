import { useEffect, useRef, useState } from "react";

interface CopyButtonProps {
  /** Texto copiado ao acionar. */
  value: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
  iconClass?: string;
  ariaLabel?: string;
  disabled?: boolean;
  onCopied?: () => void;
}

async function writeToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  document.execCommand("copy");
  field.remove();
}

/**
 * Botão de copiar padronizado: mostra "Copiado!" por 2s, `type="button"` e
 * fica desabilitado quando não há valor. Usado nos links públicos e resumos.
 */
export default function CopyButton({
  value,
  label = "Copiar",
  copiedLabel = "Copiado!",
  className = "ef-btn ef-btn-sm ef-btn-secondary",
  iconClass = "fi fi-rr-copy text-[var(--ef-accent-strong)]",
  ariaLabel,
  disabled = false,
  onCopied,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  async function handleCopy() {
    if (!value || disabled) return;
    try {
      await writeToClipboard(value);
      setCopied(true);
      onCopied?.();
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={disabled || !value}
      aria-label={ariaLabel || label}
      className={`${className} disabled:cursor-not-allowed disabled:opacity-50`}
    >
      <i className={copied ? "fi fi-rr-check text-[var(--ef-ok-ink)]" : iconClass} aria-hidden="true" />
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </button>
  );
}
