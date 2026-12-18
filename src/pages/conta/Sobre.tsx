export const APP_VERSION = "2.1.12";

/** Página "Sobre o aplicativo" — versão e descrição do projeto. */
export default function ContaSobre() {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="ef-card p-5 md:p-6">
        <div className="flex items-center justify-between rounded-tile bg-[var(--ef-tile)] px-4 py-3 text-sm">
          <span className="text-[var(--ef-muted)]">Versão do aplicativo</span>
          <span className="font-semibold text-[var(--ef-text)]">{APP_VERSION}</span>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-[var(--ef-muted)]">
          O EscalaFácil organiza escalas, voluntários e departamentos de eventos sazonais em um só
          lugar.
        </p>
      </div>
    </div>
  );
}
