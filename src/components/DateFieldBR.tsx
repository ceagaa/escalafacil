import { useEffect, useId, useRef, useState } from "react";
import { brDateToIso, isoToBrDate, maskDateBr } from "../utils/date";

interface DateFieldBRProps {
  label: string;
  /** Valor em ISO ('YYYY-MM-DD') ou "". */
  value: string;
  onChange: (iso: string) => void;
  disabled?: boolean;
}

/**
 * Campo de data no padrão brasileiro (dd/mm/aaaa), independente do idioma do
 * navegador. Um input `type="date"` nativo exibe o formato do sistema (em
 * en-US vira mm/dd/aaaa), por isso usamos um texto mascarado + botão que abre
 * o seletor nativo de calendário escondido.
 */
export default function DateFieldBR({ label, value, onChange, disabled }: DateFieldBRProps) {
  const id = useId();
  const pickerRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(() => isoToBrDate(value));

  // Sincroniza com mudanças externas (abrir edição, resetar o formulário) sem
  // apagar o que o usuário está digitando: só troca se o texto atual não
  // representar mais o mesmo valor.
  useEffect(() => {
    setText((current) => (brDateToIso(current) === (value || "") ? current : isoToBrDate(value)));
  }, [value]);

  const invalid = text.length === 10 && !brDateToIso(text);

  function handleTextChange(raw: string) {
    const masked = maskDateBr(raw);
    setText(masked);
    onChange(masked.length === 10 ? brDateToIso(masked) : "");
  }

  function openPicker() {
    const picker = pickerRef.current;
    if (!picker) return;
    if (typeof picker.showPicker === "function") {
      try {
        picker.showPicker();
        return;
      } catch {
        // Navegador sem suporte/gesto inválido — cai no clique padrão.
      }
    }
    picker.click();
  }

  return (
    <div>
      <label className="ef-label" htmlFor={id}>
        {label}
      </label>
      <div className="relative">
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
          onClick={openPicker}
          disabled={disabled}
          className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-row text-[var(--ef-muted)] transition hover:bg-[var(--ef-hover)] hover:text-[var(--ef-text-2)] disabled:opacity-50"
          aria-label="Abrir calendário"
        >
          <i className="fi fi-rr-calendar text-base" />
        </button>
        <input
          ref={pickerRef}
          type="date"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
        />
      </div>
      {invalid && (
        <p className="mt-1 text-xs text-[var(--ef-danger-ink)]" role="alert">
          Data inválida. Use o formato dd/mm/aaaa.
        </p>
      )}
    </div>
  );
}
