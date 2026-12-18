import { useState, useMemo, useCallback, type FormEvent } from "react";
import { Button, Field, Modal, ModalFooter } from "./UI";
import BottomActionBar from "./BottomActionBar";
import ActionMenu from "./ActionMenu";
import { WhatsAppIconLink, WhatsAppIcon } from "./WhatsApp";
import { createWaMeLink, parseAvailability, AVAILABILITY_SLOT_LABELS } from "../utils/helpers";
import { capitalizeFirst } from "../utils/text";
import { useModalDismiss } from "../hooks/useModalDismiss";
import EmptyState from "./EmptyState";
import type { Volunteer, VolunteerForm } from "../types";

const PAGE_SIZE = 10;

const EXTRA_PERIOD_LABELS: Record<string, string> = {
  manha: "Manhã",
  tarde: "Tarde",
};

/** Texto sem acento e em minúsculas — comparações de busca. */
function normalizeSearch(text: string): string {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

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
  const [page, setPage] = useState(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);

  // Saída padrão do modal: anima (120ms) e só então fecha/salva.
  const { closing, dismiss } = useModalDismiss();

  const activeVolunteers = volunteers.filter((volunteer) => volunteer.active !== false);
  const pendingVolunteers = volunteers.filter((volunteer) => volunteer.active === false);

  // Sugestões de busca: nomes e congregações já cadastrados que casam com o
  // que foi digitado (mesmo comportamento do SearchCombobox).
  const suggestions = useMemo(() => {
    const query = normalizeSearch(search);
    if (!query) return [];
    const names = new Set<string>();
    const congregations = new Set<string>();
    for (const volunteer of volunteers) {
      const name = (volunteer.name || "").trim();
      if (name && normalizeSearch(name).includes(query)) names.add(name);
      const congregation = (volunteer.congregation || "").trim();
      if (congregation && normalizeSearch(congregation).includes(query)) congregations.add(congregation);
    }
    return [...names, ...congregations].slice(0, 8);
  }, [volunteers, search]);

  const hasActiveFilters = search.trim() !== "";

  /** Busca por nome ou congregação, sem depender de acento ou caixa. */
  function filterVolunteers(list: Volunteer[]): Volunteer[] {
    const query = normalizeSearch(search.trim());
    if (!query) return list;
    return list.filter(
      (volunteer) =>
        normalizeSearch(volunteer.name).includes(query) ||
        normalizeSearch(volunteer.congregation || "").includes(query)
    );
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
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 pb-[calc(10rem_+_env(safe-area-inset-bottom))] md:pb-4">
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

      {/* Busca com sugestões — nome ou congregação já cadastrados */}
      <div className="relative">
        <label htmlFor="volunteer-search" className="sr-only">Buscar voluntário</label>
        <i className="fi fi-rr-search pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[var(--ef-faint)]" aria-hidden="true" />
        <input
          id="volunteer-search"
          type="search"
          role="combobox"
          aria-expanded={suggestionsOpen && suggestions.length > 0}
          aria-controls="volunteer-search-suggestions"
          aria-autocomplete="list"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); setSuggestionsOpen(true); }}
          onFocus={() => setSuggestionsOpen(true)}
          onBlur={() => window.setTimeout(() => setSuggestionsOpen(false), 150)}
          placeholder="Buscar por nome ou congregação..."
          className="ef-input !pl-10"
        />

        {suggestionsOpen && suggestions.length > 0 && (
          <ul
            id="volunteer-search-suggestions"
            role="listbox"
            aria-label="Sugestões de busca"
            className="ef-menu absolute left-0 right-0 top-full z-30 mt-1 max-h-60 overflow-auto !p-1"
          >
            {suggestions.map((suggestion) => (
              <li
                key={suggestion}
                role="option"
                aria-selected={search === suggestion}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { setSearch(suggestion); setPage(1); setSuggestionsOpen(false); }}
                className={`cursor-pointer rounded-row px-4 py-3 text-base transition ${
                  search === suggestion
                    ? "bg-[var(--ef-accent-soft)] text-[var(--ef-text)]"
                    : "text-[var(--ef-text-2)] hover:bg-[var(--ef-hover)]"
                }`}
              >
                {suggestion}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Primeiro voluntário já cadastrado: atalho de cadastro. No mobile ele
          fica fixo acima do menu do rodapé; no desktop entra na linha do fluxo.
          Mesma barra e mesmo tamanho do "Nova escala" (BottomActionBar +
          flex-1 md:flex-none). */}
      {activeVolunteers.length > 0 && (
        <BottomActionBar>
          <button
            type="button"
            onClick={openNewVolunteerModal}
            className="ef-btn ef-btn-primary flex-1 md:flex-none"
          >
            <i className="fi fi-rr-plus" aria-hidden="true" />
            Novo voluntário
          </button>
        </BottomActionBar>
      )}

      {/* Lista */}
      {tab === "ativos" ? (
        filteredActive.length === 0 ? (
          activeVolunteers.length > 0 ? (
            <EmptyState
              icon="fi fi-rr-search"
              title="Nenhum voluntário encontrado"
              description="Tente ajustar a busca."
              action="Limpar busca"
              onAction={clearFilters}
              actionClassName="mt-5 w-fit rounded-full border border-[var(--ef-border)] px-4 py-2 text-sm font-semibold text-[var(--ef-text-2)] transition-colors hover:border-[var(--ef-accent)] hover:text-[var(--ef-accent-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ef-focus)]"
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
          description={hasActiveFilters ? "Tente ajustar a busca." : "Quando voluntários se cadastrarem, eles aparecerão aqui."}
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
            <ModalFooter inForm>
              <Button type="button" variant="outline" className="flex-1" onClick={requestClose}>
                Cancelar
              </Button>
              <Button type="submit" className="flex-1">
                {volunteerForm.id ? "Salvar" : "Cadastrar"}
              </Button>
            </ModalFooter>
          </form>
        </Modal>
      )}
    </div>
  );
}
