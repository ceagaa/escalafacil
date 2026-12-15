import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";

interface CardProps {
  children?: ReactNode;
  className?: string;
}

/** Card base: superfície em cinza suave, sem borda, raio 20px. */
export function Card({ children, className = "" }: CardProps) {
  return (
    <div className={`ap-card ef-card ${className || "p-5"}`}>
      {children}
    </div>
  );
}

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

  return (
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
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[var(--ef-hover)] text-[var(--ef-muted)] transition hover:text-[var(--ef-text)]"
          >
            <i className="fi fi-rr-cross text-sm" aria-hidden="true" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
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

interface SelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
}

export function Select({ label, value, onChange, options }: SelectProps) {
  return (
    <label className="block">
      <span className="ef-label">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="ef-select"
      >
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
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
