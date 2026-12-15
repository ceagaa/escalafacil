import type { ThemePreference } from "../context/theme";
import { useTheme } from "../hooks/useTheme";

/** Opções de tema compartilhadas entre a página de Aparência e a lista de Configurações. */
export const THEME_OPTIONS: {
  value: ThemePreference;
  label: string;
  description: string;
  iconClass: string;
}[] = [
  { value: "system", label: "Automático", description: "Segue o tema do seu dispositivo", iconClass: "fi fi-rr-exchange" },
  { value: "light", label: "Claro", description: "Fundo claro e alto contraste", iconClass: "fi fi-rr-eye" },
  { value: "dark", label: "Escuro", description: "Confortável em ambientes com pouca luz", iconClass: "fi fi-rr-eye-crossed" },
];

const UNCHECKED_SVG = (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
    className="shrink-0"
  >
    <circle cx="12" cy="12" r="9" />
  </svg>
);

/**
 * Página "Aparência" — preferências de exibição do tema (automático, claro, escuro),
 * fiel ao layout de referência: parágrafo introdutório + radiogroup de 3 cartões.
 */
export default function Aparencia() {
  const { preference, setPreference } = useTheme();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <p className="text-sm leading-5 text-[var(--ef-muted)]">
        Escolha como o EscalaFácil se adapta à iluminação do seu dispositivo.
      </p>

      <div role="radiogroup" aria-label="Tema do aplicativo" className="flex flex-col gap-3">
        {THEME_OPTIONS.map((option) => {
          const selected = preference === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setPreference(option.value)}
              className={`flex w-full items-center justify-between gap-3 rounded-card border p-4 text-left transition-colors ${
                selected
                  ? "border-[var(--ef-accent-strong)]"
                  : "border-[var(--ef-border)] bg-[var(--ef-card)] hover:bg-[var(--ef-hover)]"
              }`}
              style={
                selected
                  ? { background: "color-mix(in srgb, var(--ef-secondary-container) 40%, transparent)" }
                  : undefined
              }
            >
              <span className="flex min-w-0 items-center gap-3">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-tile ${
                    selected
                      ? "bg-[var(--ef-secondary-container)] text-[var(--ef-on-secondary-container)]"
                      : "bg-[var(--ef-tile)] text-[var(--ef-muted)]"
                  }`}
                  aria-hidden="true"
                >
                  <i className={`${option.iconClass} text-xl`} />
                </span>
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-base font-semibold leading-[22px] tracking-[-0.1px] text-[var(--ef-text)]">
                    {option.label}
                  </span>
                  <span className="text-xs leading-4 text-[var(--ef-muted)]">{option.description}</span>
                </span>
              </span>
              {selected ? (
                <i
                  className="fi fi-rr-check-circle shrink-0 text-[22px] text-[var(--ef-accent-strong)]"
                  aria-hidden="true"
                />
              ) : (
                <span className="shrink-0 text-[var(--ef-border)]">{UNCHECKED_SVG}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
