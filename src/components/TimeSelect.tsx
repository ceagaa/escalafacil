import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";

/**
 * Seletor de horário no padrão brasileiro, inspirado no seletor nativo do
 * navegador (coluna de hora + coluna de minuto), porém restrito:
 * horas de 6 a 18 e minutos de 5 em 5 — sem AM/PM.
 */
export const TIME_HOURS: string[] = Array.from({ length: 13 }, (_, index) => String(index + 6));
export const TIME_MINUTES: string[] = Array.from({ length: 12 }, (_, index) =>
  String(index * 5).padStart(2, "0")
);

/** '9:45' → { hour: '9', minute: '45' }; valor vazio/inválido → ambas ''. */
function splitTime(value: string): { hour: string; minute: string } {
  const match = /^(\d{1,2}):(\d{1,2})$/.exec((value || "").trim());
  if (!match) return { hour: "", minute: "" };
  return {
    hour: String(Number(match[1])),
    minute: String(Number(match[2])).padStart(2, "0"),
  };
}

interface TimeSelectProps {
  /** Valor atual no formato 'H:MM' ('' = nada escolhido). */
  value: string;
  onChange: (value: string) => void;
  /** Rótulo acessível do campo (ex.: 'Início', 'Fim'). */
  label: string;
}

export default function TimeSelect({ value, onChange, label }: TimeSelectProps) {
  const [open, setOpen] = useState(false);
  const [hour, setHour] = useState(() => splitTime(value).hour);
  const [minute, setMinute] = useState(() => splitTime(value).minute);
  const rootRef = useRef<HTMLDivElement>(null);

  // Mantém a seleção interna em sincronia com o valor salvo (ex.: editar turno).
  useEffect(() => {
    const parts = splitTime(value);
    setHour(parts.hour);
    setMinute(parts.minute);
  }, [value]);

  // Fecha ao clicar fora.
  useEffect(() => {
    if (!open) return;
    const handleMouseDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [open]);

  // Esc fecha só o seletor — o stopPropagation evita que o Esc chegue ao
  // document e feche o modal inteiro (o Modal também escuta Esc por lá).
  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && open) {
      event.stopPropagation();
      setOpen(false);
    }
  }

  const optionClass = (isSelected: boolean) =>
    `block w-full px-3 py-1.5 text-center text-sm tabular-nums transition-colors ${
      isSelected
        ? "bg-[var(--ef-accent)] font-semibold text-[var(--ef-accent-ink)]"
        : "text-[var(--ef-text)] hover:bg-[var(--ef-hover)]"
    }`;

  // A escolha é aplicada assim que hora e minuto estão definidos — sem botão de OK.
  function selectHour(item: string) {
    setHour(item);
    if (minute) onChange(`${item}:${minute}`);
  }

  function selectMinute(item: string) {
    setMinute(item);
    if (hour) onChange(`${hour}:${item}`);
  }

  return (
    <div className="relative" ref={rootRef} onKeyDown={handleKeyDown}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="ef-input flex w-full items-center justify-between gap-2 text-left"
      >
        <span className={value ? "tabular-nums" : "text-[var(--ef-faint)]"}>
          {value || "Selecione"}
        </span>
        <i className="fi fi-rr-clock text-[var(--ef-faint)]" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`Seletor de horário — ${label}`}
          className="absolute left-0 top-[calc(100%+6px)] z-30 w-full overflow-hidden rounded-card border border-[var(--ef-border)] bg-[var(--ef-card)] shadow-xl"
        >
          <div className="grid grid-cols-2">
            <div
              role="listbox"
              aria-label="Hora"
              className="max-h-44 overflow-auto border-r border-[var(--ef-border)] py-1"
            >
              {TIME_HOURS.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="option"
                  aria-selected={hour === item}
                  onClick={() => selectHour(item)}
                  className={optionClass(hour === item)}
                >
                  {item}
                </button>
              ))}
            </div>
            <div role="listbox" aria-label="Minuto" className="max-h-44 overflow-auto py-1">
              {TIME_MINUTES.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="option"
                  aria-selected={minute === item}
                  onClick={() => selectMinute(item)}
                  className={optionClass(minute === item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
