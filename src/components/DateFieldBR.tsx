import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { brDateToIso, isoToBrDate, maskDateBr, dateToIso } from "../utils/date";
import { capitalizeFirst } from "../utils/text";

interface DateFieldBRProps {
  label: string;
  /** Valor em ISO ('YYYY-MM-DD') ou "". */
  value: string;
  onChange: (iso: string) => void;
  disabled?: boolean;
}

const WEEKDAY_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** 'YYYY-MM-DD' → Date ao meio-dia (evita deslocamento por fuso horário). */
function parseIso(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const date = new Date(`${iso}T12:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Células do mês: dias vazios no início (alinhamento ao dia da semana) + dias. */
function buildMonthCells(year: number, month: number): (number | null)[] {
  const firstWeekday = new Date(year, month, 1, 12).getDay();
  const daysInMonth = new Date(year, month + 1, 0, 12).getDate();
  const cells: (number | null)[] = Array.from({ length: firstWeekday }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);
  return cells;
}

/**
 * Campo de data no padrão brasileiro (dd/mm/aaaa), independente do idioma do
 * navegador: um input texto mascarado + botão que abre um calendário próprio.
 *
 * O calendário é um popover do design system (`.ef-menu`) portalizado no
 * `<body>` (posicionamento fixo no viewport): em vez do seletor nativo — que
 * não abre no mobile e não acompanha os tokens do projeto — ele nunca fica
 * preso/engolido dentro do modal de cadastro.
 */
export default function DateFieldBR({ label, value, onChange, disabled }: DateFieldBRProps) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(() => isoToBrDate(value));
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ left: 0, top: 0 });
  const [viewDate, setViewDate] = useState<Date>(() => {
    const base = parseIso(value) || new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1, 12);
  });

  // Sincroniza com mudanças externas (abrir edição, resetar o formulário) sem
  // apagar o que o usuário está digitando: só troca se o texto atual não
  // representar mais o mesmo valor.
  useEffect(() => {
    setText((current) => (brDateToIso(current) === (value || "") ? current : isoToBrDate(value)));
  }, [value]);

  // Fecha ao clicar fora do campo ou pressionar Escape. O popover mora fora
  // do componente (portal no <body>), por isso também é checado.
  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      // Em fase de captura: o Escape fecha só o calendário e não propaga para
      // o modal que está por baixo dele.
      event.stopPropagation();
      setOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [open]);

  // Posiciona o popover fixo no viewport: abre abaixo do campo quando há
  // espaço e acima quando não há. Como ele é portalizado, nunca fica preso
  // (engolido) dentro do modal de cadastro.
  useLayoutEffect(() => {
    if (!open) return;
    function reposition() {
      const anchor = anchorRef.current;
      const popover = popoverRef.current;
      if (!anchor || !popover) return;
      const rect = anchor.getBoundingClientRect();
      const gap = 6;
      const margin = 12;
      const width = popover.offsetWidth;
      const height = popover.offsetHeight;
      const left = Math.min(
        Math.max(margin, rect.left),
        Math.max(margin, window.innerWidth - width - margin)
      );
      const below = rect.bottom + gap;
      const above = rect.top - gap - height;
      const maxTop = Math.max(margin, window.innerHeight - height - margin);
      const top =
        below + height <= window.innerHeight - margin
          ? below
          : above >= margin
            ? above
            : maxTop;
      setPos({ left, top });
    }
    reposition();
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open]);

  const invalid = text.length === 10 && !brDateToIso(text);
  const todayIso = dateToIso(new Date());

  function handleTextChange(raw: string) {
    const masked = maskDateBr(raw);
    setText(masked);
    onChange(masked.length === 10 ? brDateToIso(masked) : "");
  }

  function toggleCalendar() {
    if (disabled) return;
    if (open) {
      setOpen(false);
      return;
    }
    const base = parseIso(value) || new Date();
    setViewDate(new Date(base.getFullYear(), base.getMonth(), 1, 12));
    setOpen(true);
  }

  function selectDay(day: number) {
    const iso = `${viewDate.getFullYear()}-${String(viewDate.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    setText(isoToBrDate(iso));
    onChange(iso);
    setOpen(false);
  }

  function moveMonth(delta: number) {
    setViewDate((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1, 12));
  }

  const monthLabel = capitalizeFirst(
    viewDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })
  );
  const selectedIso = value || "";
  const cells = buildMonthCells(viewDate.getFullYear(), viewDate.getMonth());

  return (
    <div ref={rootRef}>
      <label className="ef-label" htmlFor={id}>
        {label}
      </label>
      <div className="relative" ref={anchorRef}>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="dd/mm/aaaa"
          maxLength={10}
          value={text}
          onChange={(event) => handleTextChange(event.target.value)}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          className="ef-input"
          style={{ paddingRight: "2.75rem" }}
        />
        <button
          type="button"
          onClick={toggleCalendar}
          disabled={disabled}
          aria-label="Abrir calendário"
          aria-haspopup="dialog"
          aria-expanded={open}
          className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-row text-[var(--ef-muted)] transition hover:bg-[var(--ef-hover)] hover:text-[var(--ef-text-2)] disabled:opacity-50"
        >
          <i className="fi fi-rr-calendar text-base" />
        </button>

        {open &&
          createPortal(
            <div
              ref={popoverRef}
              role="dialog"
              aria-label="Calendário"
              className="ef-menu fixed z-[10040] w-[min(19rem,calc(100vw-2rem))] p-3"
              style={{ left: pos.left, top: pos.top }}
            >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => moveMonth(-1)}
                aria-label="Mês anterior"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--ef-muted)] transition hover:bg-[var(--ef-hover)] hover:text-[var(--ef-text)]"
              >
                <i className="fi fi-rr-angle-left text-base" aria-hidden="true" />
              </button>
              <span aria-live="polite" className="text-sm font-semibold text-[var(--ef-text)]">
                {monthLabel}
              </span>
              <button
                type="button"
                onClick={() => moveMonth(1)}
                aria-label="Próximo mês"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--ef-muted)] transition hover:bg-[var(--ef-hover)] hover:text-[var(--ef-text)]"
              >
                <i className="fi fi-rr-angle-right text-base" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-2 grid grid-cols-7 gap-1">
              {WEEKDAY_LABELS.map((weekday) => (
                <span
                  key={weekday}
                  className="text-center text-[11px] font-semibold uppercase leading-4 tracking-wide text-[var(--ef-faint)]"
                >
                  {weekday}
                </span>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1">
              {cells.map((day, index) => {
                if (day === null) return <span key={`empty-${index}`} aria-hidden="true" />;
                const iso = `${viewDate.getFullYear()}-${String(viewDate.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const isSelected = iso === selectedIso;
                const isToday = iso === todayIso;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => selectDay(day)}
                    aria-label={`${day} de ${monthLabel}`}
                    aria-current={isToday ? "date" : undefined}
                    className={`flex h-9 w-full items-center justify-center rounded-full text-sm font-medium tabular-nums transition ${
                      isSelected
                        ? "bg-[var(--ef-accent)] text-white"
                        : isToday
                          ? "border border-[var(--ef-accent-strong)] text-[var(--ef-accent-strong)]"
                          : "text-[var(--ef-text)] hover:bg-[var(--ef-hover)]"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
            </div>,
            document.body
          )}
      </div>
      {invalid && (
        <p className="mt-1 text-xs text-[var(--ef-danger-ink)]" role="alert">
          Data inválida. Use o formato dd/mm/aaaa.
        </p>
      )}
    </div>
  );
}
