import type { ReactNode } from "react";

interface ActionCardProps {
  /** Ícone Flaticon do tile, ex.: "fi fi-rr-user-add". */
  iconClass: string;
  /** Tom do tile (classes extras, ex.: tom secundário). */
  iconClassName?: string;
  title: string;
  description: string;
  /** Ações do card (botões/copiar) — renderizadas em coluna com gap 8px. */
  children: ReactNode;
}

/**
 * Card de ação (`.ef-card-action`): tile de ícone + título + descrição e as
 * ações empilhadas embaixo. Usado no "Compartilhamento rápido" do dashboard.
 */
export default function ActionCard({
  iconClass,
  iconClassName = "",
  title,
  description,
  children,
}: ActionCardProps) {
  return (
    <article className="ef-card ef-card-action p-4">
      <div className="flex items-start gap-3">
        <div className={`ef-icon-tile ${iconClassName}`.trim()}>
          <i className={`${iconClass} text-lg`} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h3 className="ef-h3">{title}</h3>
          <p className="ef-meta mt-1">{description}</p>
        </div>
      </div>
      <div className="flex flex-col gap-2">{children}</div>
    </article>
  );
}
