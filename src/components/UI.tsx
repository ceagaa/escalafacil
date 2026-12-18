import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";

type ButtonVariant = "primary" | "outline" | "danger" | "dark" | "ghost";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  square?: boolean;
  className?: string;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "ef-btn-primary",
  outline: "ef-btn-outline",
  danger: "ef-btn-danger",
  dark: "ef-btn-dark",
  ghost: "ef-btn-ghost",
};

export function Button({ children, variant = "primary", square = false, className = "", type = "button", onClick, disabled = false, ...rest }: ButtonProps) {
  const size = square ? "ef-btn-square" : "";
  const variantClass = BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary;

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`ef-btn ${variantClass} ${size} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}

interface ModalProps {
  title: ReactNode;
  children?: ReactNode;
  onClose: () => void;
  /** Repasse o `closing` de useModalDismiss para animar a saída (classe `is-closing`). */
  closing?: boolean;
}

interface ModalCloseButtonProps {
  onClose: () => void;
  className?: string;
}

/**
 * Botão circular de fechar — padrão único do cabeçalho de todo modal/diálogo
 * (36px, fundo `--ef-hover`, ícone `fi-rr-cross`).
 */
export function ModalCloseButton({ onClose, className = "" }: ModalCloseButtonProps) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Fechar"
      className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[var(--ef-hover)] text-[var(--ef-muted)] transition hover:bg-[var(--ef-tile-highest)] hover:text-[var(--ef-text)] ${className}`.trim()}
    >
      <i className="fi fi-rr-cross text-sm" aria-hidden="true" />
    </button>
  );
}

interface ModalFooterProps {
  /** Dentro de `form.space-y-4` o margin é sobrescrito (`!mt-6`, ver §5 do STYLE_GUIDE). */
  inForm?: boolean;
  /** Botões: cancelar/fechar à esquerda (flex-1), confirmar/destrutivo à direita. */
  children: ReactNode;
}

/**
 * Rodapé canônico de modal/form: `mt-6 flex gap-3` com pares
 * `ef-btn-outline flex-1` + `ef-btn-primary flex-1` (48px, pill).
 */
export function ModalFooter({ inForm = false, children }: ModalFooterProps) {
  return <div className={`${inForm ? "!mt-6" : "mt-6"} flex gap-3`}>{children}</div>;
}

export function Modal({ title, children, onClose, closing = false }: ModalProps) {
  const titleId = useRef(`modal-title-${Math.random().toString(36).slice(2, 8)}`).current;
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previousFocus.current = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => { previousFocus.current?.focus(); };
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // Portal para o <body>: o header usa `backdrop-filter`, que cria contexto de
  // contenção para elementos `fixed` — sem o portal o modal ficava centralizado
  // dentro do header (quebrado no mobile) em vez de na viewport.
  return createPortal(
    <div className={`ef-backdrop fixed inset-0 z-[60] flex items-center justify-center p-4${closing ? " is-closing" : ""}`}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`ef-modal-panel w-full max-w-lg p-5 outline-none md:p-6${closing ? " is-closing" : ""}`}
      >
        <div className="flex items-center justify-between gap-4">
          <h3 id={titleId} className="ef-h2">{title}</h3>
          <ModalCloseButton onClose={onClose} />
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>,
    document.body
  );
}

interface FieldProps {
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
}

export function Field({ label, value, onChange, required = false, placeholder = "" }: FieldProps) {
  return (
    <label className="block">
      <span className="ef-label">{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        className="ef-input"
      />
    </label>
  );
}

interface LiveNowBadgeProps {
  color: string;
  backgroundColor: string;
}

export function LiveNowBadge({ color, backgroundColor }: LiveNowBadgeProps) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide"
      style={{ backgroundColor, color }}
    >
      <span className="relative flex h-2 w-2">
        <span
          className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
          style={{ backgroundColor: color }}
        />
        <span
          className="relative inline-flex h-2 w-2 rounded-full"
          style={{ backgroundColor: color }}
        />
      </span>
      AGORA
    </span>
  );
}
