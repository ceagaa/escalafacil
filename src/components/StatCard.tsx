import type { ReactNode } from "react";

interface StatCardProps {
  /** Rótulo curto acima do valor (`.ef-eyebrow`). */
  label: string;
  /** Ícone Flaticon à direita, ex.: "fi fi-rr-users". */
  iconClass: string;
  /** Tom do ícone (classe de cor Tailwind). */
  iconClassName?: string;
  /** Valor numérico — pode ser nó condicional (ex.: "3/8" ou "—"). */
  value: ReactNode;
  /** Legenda ao lado do valor. */
  caption: ReactNode;
  /** Tom da legenda. */
  captionClassName?: string;
  /** Rótulo de acessibilidade (o card é um botão de navegação). */
  ariaLabel: string;
  onClick: () => void;
}

/**
 * Card de indicador (KPI) do dashboard: eyebrow + ícone, valor display e
 * legenda. É um botão — clique navega para a tela correspondente.
 */
export default function StatCard({
  label,
  iconClass,
  iconClassName = "text-[var(--ef-accent-strong)]",
  value,
  caption,
  captionClassName = "text-[var(--ef-muted)]",
  ariaLabel,
  onClick,
}: StatCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className="ef-card ef-card-hover flex flex-col gap-2 p-4 text-left"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="ef-eyebrow">{label}</span>
        <i className={`${iconClass} text-[18px] ${iconClassName}`.trim()} aria-hidden="true" />
      </span>
      <span className="flex flex-wrap items-baseline gap-1">
        <span className="text-[28px] font-bold leading-[34px] tracking-[-0.4px] text-[var(--ef-text)] tabular-nums">
          {value}
        </span>
        <span className={`text-xs leading-4 ${captionClassName}`.trim()}>{caption}</span>
      </span>
    </button>
  );
}
