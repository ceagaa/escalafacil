import { useState, useMemo, useCallback, type FormEvent } from "react";
import { Button, Field, Modal } from "./UI";
import ActionMenu from "./ActionMenu";
import { WhatsAppIconLink, WhatsAppIcon } from "./WhatsApp";
import { createWaMeLink, parseAvailability, AVAILABILITY_SLOT_LABELS } from "../utils/helpers";
import { capitalizeFirst } from "../utils/text";
import { useModalDismiss } from "../hooks/useModalDismiss";
import EmptyState from "./EmptyState";
import type { Volunteer, VolunteerForm } from "../types";

const PAGE_SIZE = 10;

const PERIOD_ORDER = [
  "sexta-manha",
  "sexta-tarde",
  "sabado-manha",
  "sabado-tarde",
  "domingo-manha",
  "domingo-tarde",
  "manha",
  "tarde",
];

const EXTRA_PERIOD_LABELS: Record<string, string> = {
  manha: "Manhã",
  tarde: "Tarde",
};

function periodLabel(id: string): string {
  return AVAILABILITY_SLOT_LABELS[id] || EXTRA_PERIOD_LABELS[id] || id;
}

/** Iniciais para o avatar de 40px da linha de voluntário. */
function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
}

const AVAILABILITY_CHIP =
  "rounded-row bg-[var(--ef-tile)] px-2 py-0.5 text-[11px] font-semibold leading-[14px] tracking-[0.4px] text-[var(--ef-muted)]";

/** Chips curtos da referência ("Sex M", "Sáb T"...) com o rótulo completo no title. */
const SHORT_SLOT_LABELS: Record<string, string> = {
  "sexta-manha": "Sex M",
  "sexta-tarde": "Sex T",
  "sabado-manha": "Sáb M",
  "sabado-tarde": "Sáb T",
  "domingo-manha": "Dom M",
  "domingo-tarde": "Dom T",
};

function shortSlotLabel(id: string): string {
  return SHORT_SLOT_LABELS[id] || periodLabel(id);
}

function AvailabilityChips({ slots }: { slots: string[] }) {
  if (slots.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1 pt-1">
      {slots.map((slot) => (
        <span key={slot} title={periodLabel(slot)} className={AVAILABILITY_CHIP}>
          {shortSlotLabel(slot)}
        </span>
      ))}
    </div>
  );
}

export interface VolunteersViewProps {
  volunteers: Volunteer[];
  volunteerForm: VolunteerForm;
  setVolunteerForm: (form: VolunteerForm) => void;
  onSave: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onEdit: (volunteer: Volunteer) => void;
  onDelete: (volunteerId: string) => void;
  onCancel: () => void;
  onApprove: (volunteerId: string) => Promise<void>;
  onReject: (volunteerId: string) => Promise<void>;
  departmentName?: string;
}

export default function VolunteersView({
  volunteers,
  volunteerForm,
  setVolunteerForm,
  onSave,
  onEdit,
  onDelete,
  onCancel,
  onApprove,
  onReject,
  departmentName = "",
}: VolunteersViewProps) {
  const [tab, setTab] = useState("ativos");
  const [justApproved, setJustApproved] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [congregationFilter, setCongregationFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Saída padrão do modal: anima (120ms) e só então fecha/salva.
  const { closing, dismiss } = useModalDismiss();

  const activeVolunteers = volunteers.filter((volunteer) => volunteer.active !== false);
  const pendingVolunteers = volunteers.filter((volunteer) => volunteer.active === false);

  const congregationOptions = useMemo(() => {
    const names = new Set<string>();
    for (const volunteer of volunteers) {
      const name = (volunteer.congregation || "").trim();
      if (name) names.add(name);
    }
    return [...names].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [volunteers]);

  const periodOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const volunteer of volunteers) {
      for (const slot of parseAvailability(volunteer.availability)) ids.add(slot);
    }
    const rank = (id: string) => {
      const index = PERIOD_ORDER.indexOf(id);
      return index === -1 ? PERIOD_ORDER.length : index;
    };
    return [...ids]
      .sort((a, b) => rank(a) - rank(b) || periodLabel(a).localeCompare(periodLabel(b), "pt-BR"))
      .map((id) => ({ id, label: periodLabel(id) }));
  }, [volunteers]);

  const hasActiveFilters =
    search.trim() !== "" || congregationFilter !== "all" || periodFilter !== "all";

  const activeFilterCount =
    (search.trim() !== "" ? 1 : 0) +
    (congregationFilter !== "all" ? 1 : 0) +
    (periodFilter !== "all" ? 1 : 0);

  function filterVolunteers(list: Volunteer[]): Volunteer[] {
    const q = search.trim().toLowerCase();
    return list.filter((v) => {
      if (congregationFilter !== "all" && (v.congregation || "").trim() !== congregationFilter) {
        return false;
      }
      if (periodFilter !== "all" && !parseAvailability(v.availability).includes(periodFilter)) {
        return false;
      }
      if (q && !v.name.toLowerCase().includes(q) && !(v.congregation || "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }

  const filteredActive = filterVolunteers(activeVolunteers);
  const filteredPending = filterVolunteers(pendingVolunteers);

  const currentList = tab === "ativos" ? filteredActive : filteredPending;
  const totalPages = Math.max(1, Math.ceil(currentList.length / PAGE_SIZE));
  const paginatedList = currentList.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function handleTabChange(newTab: string) {
    setTab(newTab);
    setSearch("");
    setPage(1);
  }

  function clearFilters() {
    setSearch("");
    setCongregationFilter("all");
    setPeriodFilter("all");
    setPage(1);
  }

  function openNewVolunteerModal() {
    setVolunteerForm({ id: null, name: "", congregation: "", phone: "" });
    setIsModalOpen(true);
  }

  function handleEditVolunteer(volunteer: Volunteer) {
    onEdit(volunteer);
    setIsModalOpen(true);
  }

  const requestClose = useCallback(() => {
    void dismiss(() => {
      setIsModalOpen(false);
      onCancel();
    });
  }, [dismiss, onCancel]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await dismiss(async () => {
      await onSave(e);
      setIsModalOpen(false);
    });
  }

  async function handleApprove(volunteer: Volunteer) {
    setJustApproved((current) => [...current, volunteer.id]);
    try {
      await onApprove(volunteer.id);
    } catch {
      setJustApproved((current) => current.filter((id) => id !== volunteer.id));
    }
  }

  async function handleReject(volunteerId: string) {
    try {
      await onReject(volunteerId);
    } catch {
      // error handled upstream
    }
  }

  function approveMessage(volunteer: Volunteer) {
    return `Olá ${volunteer.name}, seu cadastro no departamento ${departmentName} foi aprovado! Em breve você receberá suas designações.`;
  }

  function whatsappShortcut(volunteer: Volunteer) {
    if (!justApproved.includes(volunteer.id) || !volunteer.phone) return null;
    return (
      <a
        href={createWaMeLink(volunteer.phone, approveMessage(volunteer))}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-whatsapp/10 px-3 py-1 text-xs font-semibold text-whatsapp-dark transition hover:bg-whatsapp/20"
      >
        <WhatsAppIcon className="h-3.5 w-3.5" />
        Avisar no WhatsApp
      </a>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 pb-20 md:pb-4">
      {/* Abas segmentadas com contagem (segmented control do design system) */}
      <div className="ef-tabs">
        <button
          type="button"
          onClick={() => handleTabChange("ativos")}
          className={`ef-tab ${tab === "ativos" ? "is-active" : ""}`}
        >
          Ativos
          <span className="ml-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--ef-secondary-container)] px-1.5 text-[11px] font-semibold leading-none tabular-nums text-[var(--ef-on-secondary-container)]">
            {activeVolunteers.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => handleTabChange("fila")}
          className={`ef-tab ${tab === "fila" ? "is-active" : ""}`}
        >
          Fila de aprovação
          {pendingVolunteers.length > 0 ? (
            <span
              title={`${pendingVolunteers.length} aguardando aprovação`}
              className="ml-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--ef-warn-soft)] px-1.5 text-[11px] font-semibold leading-none tabular-nums text-[var(--ef-warn-ink)]"
            >
              {pendingVolunteers.length}
            </span>
          ) : (
            <span className="ml-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--ef-tile-high)] px-1.5 text-[11px] font-semibold leading-none tabular-nums text-[var(--ef-muted)]">
              0
            </span>
          )}
        </button>
      </div>

      {/* Busca + botão Filtros (linha compacta da referência) */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <label htmlFor="volunteer-search" className="sr-only">Buscar voluntário</label>
          <i className="fi fi-rr-search pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[var(--ef-faint)]" aria-hidden="true" />
          <input
            id="volunteer-search"
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Buscar por nome ou congregação..."
            className="ef-input !pl-10"
          />
        </div>

        <button
          type="button"
          onClick={() => setFiltersOpen((open) => !open)}
          aria-expanded={filtersOpen}
          className={`inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition ${
            filtersOpen || activeFilterCount > 0
              ? "border-[var(--ef-accent)] bg-[var(--ef-accent-soft)] text-[var(--ef-accent-strong)]"
              : "border-[var(--ef-border)] bg-[var(--ef-tile)] text-[var(--ef-text)] hover:bg-[var(--ef-tile-high)]"
          }`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
            <circle cx="15" cy="7" r="2.2" fill="currentColor" stroke="none" />
            <circle cx="9" cy="17" r="2.2" fill="currentColor" stroke="none" />
          </svg>
          Filtros
          {activeFilterCount > 0 && (
            <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--ef-secondary-container)] px-1.5 text-[11px] font-semibold leading-none tabular-nums text-[var(--ef-on-secondary-container)]">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Painel de filtros (revelado pelo botão Filtros) */}
      {filtersOpen && (
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <label htmlFor="volunteer-congregation" className="sr-only">Filtrar por congregação</label>
          <select
            id="volunteer-congregation"
            value={congregationFilter}
            onChange={(e) => { setCongregationFilter(e.target.value); setPage(1); }}
            aria-label="Filtrar por congregação"
            className="ef-select md:w-52"
          >
            <option value="all">Todas as congregações</option>
            {congregationOptions.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>

          {periodOptions.length > 0 && (
            <>
              <label htmlFor="volunteer-period" className="sr-only">Filtrar por período</label>
              <select
                id="volunteer-period"
                value={periodFilter}
                onChange={(e) => { setPeriodFilter(e.target.value); setPage(1); }}
                aria-label="Filtrar por período"
                className="ef-select md:w-52"
              >
                <option value="all">Todos os períodos</option>
                {periodOptions.map((option) => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </select>
            </>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex w-fit items-center gap-1 text-xs font-semibold text-[var(--ef-accent-strong)] transition hover:underline"
            >
              <i className="fi fi-rr-cross-small text-xs" aria-hidden="true" />
              Limpar filtros
            </button>
          )}
        </div>
      )}

      {/* Primeiro voluntário já cadastrado: atalho de cadastro no topo da lista */}
      {activeVolunteers.length > 0 && (
        <button
          type="button"
          onClick={openNewVolunteerModal}
          className="ef-btn ef-btn-primary w-full"
        >
          <i className="fi fi-rr-plus" aria-hidden="true" />
          Novo voluntário
        </button>
      )}

      {/* Lista */}
      {tab === "ativos" ? (
        filteredActive.length === 0 ? (
          activeVolunteers.length > 0 ? (
            <EmptyState
              icon="fi fi-rr-search"
              title="Nenhum voluntário encontrado"
              description="Tente ajustar a busca ou os filtros."
            />
          ) : (
            <EmptyState
              icon="fi fi-rr-user-add"
              title="Nenhum voluntário ainda"
              description="Comece cadastrando o primeiro voluntário do departamento."
              action="Clique aqui para cadastrar o primeiro"
              onAction={openNewVolunteerModal}
              actionClassName="mt-5 w-full rounded-card border border-dashed border-[var(--ef-border)] px-4 py-6 text-center text-sm text-[var(--ef-muted)] transition-colors hover:border-[var(--ef-accent)] hover:text-[var(--ef-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ef-focus)]"
            />
          )
        ) : (
          <ul className="flex flex-col gap-2">
            {paginatedList.map((volunteer) => {
              const slots = parseAvailability(volunteer.availability);
              return (
                <li
                  key={volunteer.id}
                  className="flex items-center justify-between gap-3 rounded-card border border-[var(--ef-border)] bg-[var(--ef-card)] p-4"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="ef-avatar shrink-0" aria-hidden="true">
                      {initialsOf(volunteer.name)}
                    </span>
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex items-center gap-1.5">
                        <h3 className="ef-h3 truncate">{volunteer.name}</h3>
                        {volunteer.phone && (
                          <WhatsAppIconLink phone={volunteer.phone} label={volunteer.name} compact />
                        )}
                      </div>
                      <p className="ef-meta">
                        {volunteer.congregation ? (
                          <>Congregação <span>{volunteer.congregation}</span></>
                        ) : (
                          "Sem congregação"
                        )}
                      </p>
                      <AvailabilityChips slots={slots} />
                      {whatsappShortcut(volunteer)}
                    </div>
                  </div>
                  <ActionMenu
                    label={`Opções de ${volunteer.name}`}
                    items={[
                      {
                        label: "Editar",
                        iconClass: "fi fi-rr-pencil text-xs",
                        ariaLabel: "Editar voluntário",
                        onSelect: () => handleEditVolunteer(volunteer),
                      },
                      {
                        label: "Excluir",
                        iconClass: "fi fi-rr-trash text-xs",
                        danger: true,
                        ariaLabel: "Excluir voluntário",
                        onSelect: () => onDelete(volunteer.id),
                      },
                    ]}
                  />
                </li>
              );
            })}
          </ul>
        )
      ) : filteredPending.length === 0 ? (
        <EmptyState
          icon="fi fi-rr-user-add"
          title={hasActiveFilters ? "Nenhum cadastro encontrado" : "Nenhum cadastro aguardando aprovação"}
          description={hasActiveFilters ? "Tente ajustar a busca ou os filtros." : "Quando voluntários se cadastrarem, eles aparecerão aqui."}
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {paginatedList.map((volunteer) => {
            const slots = parseAvailability(volunteer.availability);
            return (
              <li
                key={volunteer.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-[var(--ef-border)] bg-[var(--ef-card)] p-4"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="ef-avatar shrink-0" aria-hidden="true">
                    {initialsOf(volunteer.name)}
                  </span>
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex items-center gap-1.5">
                      <h3 className="ef-h3 truncate">{volunteer.name}</h3>
                      {volunteer.phone && (
                        <WhatsAppIconLink phone={volunteer.phone} label={volunteer.name} compact />
                      )}
                    </div>
                    <p className="ef-meta">
                      {volunteer.congregation ? (
                        <>Congregação <span>{volunteer.congregation}</span></>
                      ) : (
                        "Sem congregação"
                      )}
                    </p>
                    <AvailabilityChips slots={slots} />
                    {whatsappShortcut(volunteer)}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button onClick={() => handleApprove(volunteer)} className="ef-btn-sm">
                    {justApproved.includes(volunteer.id) ? (
                      <span className="flex items-center gap-1.5"><i className="fi fi-rr-check text-xs" /> Aprovado</span>
                    ) : "Aprovar"}
                  </Button>
                  <Button
                    variant="outline"
                    className="!text-[var(--ef-danger-ink)] hover:!bg-[var(--ef-danger-tint)]"
                    onClick={() => handleReject(volunteer.id)}
                  >
                    Recusar
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {currentList.length > PAGE_SIZE && (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-full px-3 py-1.5 text-sm font-medium text-[var(--ef-text-2)] transition hover:bg-[var(--ef-hover)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Anterior
          </button>
          <span className="text-sm text-[var(--ef-muted)]">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-full px-3 py-1.5 text-sm font-medium text-[var(--ef-text-2)] transition hover:bg-[var(--ef-hover)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Próximo
          </button>
        </div>
      )}

      {isModalOpen && (
        <Modal
          title={volunteerForm.id ? "Editar voluntário" : "Novo voluntário"}
          onClose={requestClose}
          closing={closing}
        >
          <form className="space-y-4" onSubmit={handleSubmit}>
            <Field
              label="Nome"
              placeholder="Nome completo"
              value={volunteerForm.name}
              onChange={(value) => setVolunteerForm({ ...volunteerForm, name: capitalizeFirst(value) })}
              required
            />
            <Field
              label="Congregação"
              placeholder="Ex: Bancários"
              value={volunteerForm.congregation}
              onChange={(value) => setVolunteerForm({ ...volunteerForm, congregation: capitalizeFirst(value) })}
            />
            <Field
              label="WhatsApp"
              placeholder="Ex: 83999999999"
              value={volunteerForm.phone}
              onChange={(value) => setVolunteerForm({ ...volunteerForm, phone: value })}
            />
            <div className="!mt-6 flex gap-3">
              <Button type="button" variant="outline" className="flex-1" onClick={requestClose}>
                Cancelar
              </Button>
              <Button type="submit" className="flex-1">
                {volunteerForm.id ? "Salvar" : "Cadastrar"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
