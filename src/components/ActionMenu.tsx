import { useEffect, useRef, useState } from "react";

export interface ActionMenuItem {
  label: string;
  iconClass?: string;
  danger?: boolean;
  /** Nome acessível do item quando o rótulo sozinho não basta. */
  ariaLabel?: string;
  onSelect: () => void;
}

interface ActionMenuProps {
  /** Nome acessível do gatilho, ex.: "Opções do voluntário". */
  label: string;
  items: ActionMenuItem[];
  triggerClassName?: string;
  menuClassName?: string;
}

const DEFAULT_TRIGGER_CLASS =
  "flex h-9 w-9 items-center justify-center rounded-full text-[var(--ef-faint)] transition hover:bg-[var(--ef-hover)] hover:text-[var(--ef-text-2)]";

/**
 * Menu kebab padronizado (⋮) usado nas listas do painel: eventos, voluntários
 * e turnos. Fecha ao clicar fora ou com Esc e expõe `role="menu"`.
 */
export default function ActionMenu({ label, items, triggerClassName, menuClassName }: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (items.length === 0) return null;

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        className={triggerClassName || DEFAULT_TRIGGER_CLASS}
      >
        <i className="fi fi-rr-menu-dots-vertical text-base" aria-hidden="true" />
      </button>
      {open && (
        <div
          role="menu"
          aria-label={label}
          className={`ef-menu absolute right-0 top-full z-20 mt-1 w-44 overflow-hidden p-1 ${menuClassName || ""}`}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              aria-label={item.ariaLabel || item.label}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={`ef-menu-item ${item.danger ? "!text-[var(--ef-danger-ink)] hover:!bg-[var(--ef-danger-tint)]" : ""}`}
            >
              {item.iconClass && <i className={item.iconClass} aria-hidden="true" />}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
