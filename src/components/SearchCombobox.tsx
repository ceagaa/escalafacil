import { useState, useRef, useEffect, useId, useCallback, type KeyboardEvent } from "react";

export interface ComboboxOption {
  value: string;
  label: string;
}

function normalize(text: unknown): string {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

interface SearchComboboxProps {
  /** Texto do label do campo. */
  label: string;
  options: ComboboxOption[];
  value?: string | null;
  /** Recebe o `value` da opção (não o texto digitado). */
  onChange: (value: string) => void;
  onValidate?: (valid: boolean) => void;
  disabled?: boolean;
  loading?: boolean;
  placeholder?: string;
  disabledPlaceholder?: string;
  loadingPlaceholder?: string;
  emptyMessage?: string;
  invalidMessage?: string;
  /** Ex.: (n) => `+${n} cidades restantes` */
  remainingLabel?: (remaining: number) => string;
  clearLabel?: string;
  maxVisible?: number;
}

/**
 * Campo de seleção com busca: o usuário pode digitar para filtrar e também
 * escolher na lista (mouse, setas, Enter). Só propaga valores existentes em
 * `options`, mantendo o campo em sincronia com o texto exibido.
 */
export default function SearchCombobox({
  label,
  options,
  value,
  onChange,
  onValidate,
  disabled,
  loading,
  placeholder = "Digite para buscar...",
  disabledPlaceholder,
  loadingPlaceholder,
  emptyMessage = "Nenhum resultado encontrado",
  invalidMessage,
  remainingLabel,
  clearLabel = "Limpar busca",
  maxVisible = 8,
}: SearchComboboxProps) {
  const inputId = useId();
  const listId = useId();

  const labelFor = useCallback(
    (val: string | null | undefined): string =>
      options.find((option) => option.value === val)?.label ?? "",
    [options]
  );

  const [inputValue, setInputValue] = useState(() => labelFor(value));
  const [isOpen, setIsOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const [touched, setTouched] = useState(false);
  const [valid, setValid] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const previousValue = useRef(value);

  // Sincroniza o texto apenas quando o valor controlado muda (ex.: reset do form),
  // sem apagar o que o usuário está digitando a cada render.
  useEffect(() => {
    if (previousValue.current === value) return;
    previousValue.current = value;
    setInputValue(labelFor(value));
    setValid(true);
  }, [value, options, labelFor]);

  useEffect(() => {
    setHighlightIndex(-1);
  }, [inputValue]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filtered = inputValue.trim()
    ? options.filter((option) => normalize(option.label).includes(normalize(inputValue)))
    : options;

  const visibleItems = filtered.slice(0, maxVisible);

  function findExact(text: string): ComboboxOption | undefined {
    const normalized = normalize(text);
    return options.find(
      (option) =>
        normalize(option.label) === normalized || normalize(option.value) === normalized
    );
  }

  function commit(option: ComboboxOption) {
    setInputValue(option.label);
    setValid(true);
    setTouched(true);
    setIsOpen(false);
    onValidate?.(true);
    if (option.value !== value) onChange(option.value);
  }

  function handleBlur() {
    setTimeout(() => {
      setIsOpen(false);
      setTouched(true);
      const match = findExact(inputValue);
      if (match) {
        commit(match);
      } else if (inputValue.trim()) {
        setValid(false);
        onValidate?.(false);
      }
    }, 150);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!isOpen) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setIsOpen(true);
        setHighlightIndex(0);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIndex((prev) => (prev < visibleItems.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((prev) => (prev > 0 ? prev - 1 : visibleItems.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (highlightIndex >= 0 && highlightIndex < visibleItems.length) {
        commit(visibleItems[highlightIndex]);
        inputRef.current?.blur();
      } else {
        const match = findExact(inputValue);
        if (match) {
          commit(match);
          inputRef.current?.blur();
        }
      }
    } else if (e.key === "Escape") {
      setIsOpen(false);
      inputRef.current?.blur();
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setInputValue(val);
    setIsOpen(true);
    setTouched(true);

    if (!val.trim()) {
      setValid(false);
      onValidate?.(false);
      return;
    }

    const match = findExact(val);
    if (match) {
      setValid(true);
      onValidate?.(true);
      if (match.value !== value) onChange(match.value);
    } else {
      setValid(false);
      onValidate?.(false);
    }
  }

  function handleClear() {
    setInputValue("");
    setValid(false);
    setTouched(true);
    onValidate?.(false);
    if (value) onChange("");
    inputRef.current?.focus();
  }

  const showInvalid = touched && Boolean(inputValue.trim()) && !valid;
  const activePlaceholder = disabled
    ? disabledPlaceholder ?? placeholder
    : loading
      ? loadingPlaceholder ?? placeholder
      : placeholder;

  return (
    <div ref={containerRef} className="relative">
      <label htmlFor={inputId} className="ef-label">
        {label}
      </label>
      <div className="relative mt-1">
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            isOpen && highlightIndex >= 0 ? `${listId}-option-${highlightIndex}` : undefined
          }
          aria-invalid={showInvalid || undefined}
          value={inputValue}
          onChange={handleChange}
          onFocus={() => {
            if (!disabled) setIsOpen(true);
          }}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={activePlaceholder}
          autoComplete="off"
          className={`ef-input pr-10 ${showInvalid ? "!border-[var(--ef-danger)]" : ""} ${
            disabled ? "cursor-not-allowed opacity-60" : ""
          }`}
        />
        {loading && (
          <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--ef-border)] border-t-[var(--ef-accent)]" />
          </div>
        )}
        {!loading && !disabled && inputValue && (
          <button
            type="button"
            onClick={handleClear}
            aria-label={clearLabel}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ef-faint)] transition hover:text-[var(--ef-text-2)]"
          >
            <i className="fi fi-rr-cross-small text-base" aria-hidden="true" />
          </button>
        )}
      </div>

      {isOpen && !disabled && !loading && visibleItems.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="ef-menu absolute z-50 mt-1 max-h-60 w-full overflow-auto !p-1"
        >
          {visibleItems.map((option, index) => (
            <li
              key={option.value}
              role="option"
              id={`${listId}-option-${index}`}
              aria-selected={option.value === value}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => commit(option)}
              className={`cursor-pointer rounded-[10px] px-4 py-3 text-base transition ${
                index === highlightIndex
                  ? "bg-[var(--ef-accent-soft)] text-[var(--ef-text)]"
                  : "bg-transparent text-[var(--ef-text-2)] hover:bg-[var(--ef-hover)]"
              }`}
            >
              {option.label}
            </li>
          ))}
          {remainingLabel && filtered.length > maxVisible && (
            <li className="px-4 py-2 text-center text-xs text-[var(--ef-faint)]">
              {remainingLabel(filtered.length - maxVisible)}
            </li>
          )}
        </ul>
      )}

      {isOpen && !disabled && !loading && inputValue.trim() && filtered.length === 0 && (
        <div className="ef-menu absolute z-50 mt-1 w-full p-4 text-center">
          <p className="text-sm text-[var(--ef-muted)]">{emptyMessage}</p>
        </div>
      )}

      {showInvalid && invalidMessage && (
        <p className="mt-1.5 text-xs text-[var(--ef-danger-ink)]">{invalidMessage}</p>
      )}
    </div>
  );
}
