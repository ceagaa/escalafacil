import { useState, useMemo, type FormEvent } from "react";
import { Card, Button, IconButton, Field, Modal } from "./UI";
import { WhatsAppIconLink, WhatsAppIcon } from "./WhatsApp";
import { createWaMeLink, parseAvailability, AVAILABILITY_SLOT_LABELS } from "../utils/helpers";
import { capitalizeFirst } from "../utils/text";
import EmptyState from "./EmptyState";
import type { Volunteer, VolunteerForm } from "../types";

const PAGE_SIZE = 10;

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

  const activeVolunteers = volunteers.filter((volunteer) => volunteer.active !== false);
  const pendingVolunteers = volunteers.filter((volunteer) => volunteer.active === false);

  const filteredActive = useMemo(() => {
    if (!search.trim()) return activeVolunteers;
    const q = search.toLowerCase();
    return activeVolunteers.filter(
      (v) => v.name.toLowerCase().includes(q) || (v.congregation || "").toLowerCase().includes(q)
    );
  }, [activeVolunteers, search]);

  const filteredPending = useMemo(() => {
    if (!search.trim()) return pendingVolunteers;
    const q = search.toLowerCase();
    return pendingVolunteers.filter(
      (v) => v.name.toLowerCase().includes(q) || (v.congregation || "").toLowerCase().includes(q)
    );
  }, [pendingVolunteers, search]);

  const currentList = tab === "ativos" ? filteredActive : filteredPending;
  const totalPages = Math.max(1, Math.ceil(currentList.length / PAGE_SIZE));
  const paginatedList = currentList.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function handleTabChange(newTab: string) {
    setTab(newTab);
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

  function handleCloseModal() {
    setIsModalOpen(false);
    onCancel();
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await onSave(e);
    setIsModalOpen(false);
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

  return (
    <div className="space-y-6">
      <div className="ef-tabs">
        <button
          type="button"
          onClick={() => handleTabChange("ativos")}
          className={`ef-tab ${tab === "ativos" ? "is-active" : ""}`}
        >
          Ativos
          <span className="ml-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--ef-hover)] px-1.5 text-[10px] font-bold leading-none text-[var(--ef-muted)]">
            {activeVolunteers.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => handleTabChange("fila")}
          className={`ef-tab ${tab === "fila" ? "is-active" : ""}`}
        >
          Fila de Aprovação
          {pendingVolunteers.length > 0 ? (
            <span
              title={`${pendingVolunteers.length} aguardando aprovação`}
              className="ml-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--ef-accent)] px-1.5 text-[10px] font-bold leading-none text-[var(--ef-accent-ink)] shadow-sm"
            >
              {pendingVolunteers.length}
            </span>
          ) : (
            <span className="ml-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--ef-hover)] px-1.5 text-[10px] font-bold leading-none text-[var(--ef-muted)]">
              0
            </span>
          )}
        </button>
      </div>

      <Card className="ap-form-card p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="ef-eyebrow">
              {tab === "ativos" ? "Lista" : "Fila de Aprovação"}
            </p>
            <h3 className="ef-h2 mt-1">
              {tab === "ativos" ? "Voluntários ativos" : "Cadastros aguardando aprovação"}
            </h3>
          </div>
          <div className="flex items-center gap-3">
            {tab === "ativos" && filteredActive.length > 0 && (
              <Button onClick={openNewVolunteerModal}>
                <i className="fi fi-rr-plus text-sm" /> Novo Voluntário
              </Button>
            )}
            <span className="ef-badge ef-badge-neutral">
              {currentList.length} cadastro{currentList.length !== 1 ? "s" : ""}
            </span>
          </div>
        </div>

        <div className="mt-4">
          <label htmlFor="volunteer-search" className="sr-only">Buscar voluntário</label>
          <div className="relative">
            <i className="fi fi-rr-search absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[var(--ef-faint)]" aria-hidden="true" />
            <input
              id="volunteer-search"
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Buscar por nome ou congregação..."
              className="ef-input !pl-10"
            />
          </div>
        </div>

        {tab === "ativos" ? (
          <div className="mt-5 divide-y divide-[var(--ef-border)]">
            {filteredActive.length === 0 ? (
              search ? (
                <EmptyState
                  icon="fi fi-rr-search"
                  title="Nenhum voluntário encontrado"
                  description="Tente buscar por outro termo."
                />
              ) : (
                <button
                  type="button"
                  onClick={openNewVolunteerModal}
                  className="group flex w-full flex-col items-center justify-center rounded-card border-2 border-dashed border-[var(--ef-border)] py-12 text-center transition hover:border-[var(--ef-accent)] hover:bg-[var(--ef-accent-soft)]"
                >
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--ef-hover)] transition group-hover:bg-[var(--ef-accent-soft)]">
                    <i className="fi fi-rr-plus text-2xl text-[var(--ef-faint)] transition group-hover:text-[var(--ef-accent-strong)]" />
                  </div>
                  <p className="mt-4 text-base font-semibold text-[var(--ef-text-2)] transition group-hover:text-[var(--ef-text)]">Novo Voluntário</p>
                  <p className="mt-1 text-sm text-[var(--ef-muted)]">Clique cadastrar o primeiro voluntário</p>
                </button>
              )
            ) : (
              paginatedList.map((volunteer) => (
                <div key={volunteer.id} className="flex items-center justify-between gap-3 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-[15px] font-semibold text-[var(--ef-text)]">
                      <span className="truncate">{volunteer.name}</span>
                      {volunteer.phone && <WhatsAppIconLink phone={volunteer.phone} label={volunteer.name} compact />}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[var(--ef-muted)]">
                      <span>{volunteer.congregation || "Sem congregação"}</span>
                    </div>
                    {justApproved.includes(volunteer.id) && volunteer.phone && (
                      <a
                        href={createWaMeLink(volunteer.phone, approveMessage(volunteer))}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-whatsapp/10 px-3 py-1 text-xs font-semibold text-whatsapp-dark transition hover:bg-whatsapp/20"
                      >
                        <WhatsAppIcon className="h-3.5 w-3.5" />
                        Avisar no WhatsApp
                      </a>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <IconButton label="Editar voluntário" iconClass="fi fi-rr-pencil" onClick={() => handleEditVolunteer(volunteer)} />
                    <IconButton label="Excluir voluntário" iconClass="fi fi-rr-trash" onClick={() => onDelete(volunteer.id)} />
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="mt-5 divide-y divide-[var(--ef-border)]">
            {filteredPending.length === 0 ? (
              <EmptyState
                icon="fi fi-rr-user-add"
                title={search ? "Nenhum cadastro encontrado" : "Nenhum cadastro aguardando aprovação"}
                description={search ? "Tente buscar por outro termo." : "Quando voluntários se cadastrarem, eles aparecerão aqui."}
              />
            ) : (
              paginatedList.map((volunteer) => {
                const slots = parseAvailability(volunteer.availability);
                return (
                  <div key={volunteer.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold text-[var(--ef-text)]">{volunteer.name}</p>
                      <p className="mt-0.5 text-sm text-[var(--ef-muted)]">
                        {volunteer.congregation || "Sem congregação"}
                      </p>
                      {slots.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {slots.map((slot) => (
                            <span
                              key={slot}
                              className="ef-badge ef-badge-neutral !py-0.5 !text-[11px]"
                            >
                              {AVAILABILITY_SLOT_LABELS[slot] || slot}
                            </span>
                          ))}
                        </div>
                      )}
                      {justApproved.includes(volunteer.id) && volunteer.phone && (
                        <a
                          href={createWaMeLink(volunteer.phone, approveMessage(volunteer))}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-whatsapp/10 px-3 py-1 text-xs font-semibold text-whatsapp-dark transition hover:bg-whatsapp/20"
                        >
                          <WhatsAppIcon className="h-3.5 w-3.5" />
                          Avisar no WhatsApp
                        </a>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button onClick={() => handleApprove(volunteer)}>
                        {justApproved.includes(volunteer.id) ? (
                          <span className="flex items-center gap-1.5"><i className="fi fi-rr-check text-xs" /> Aprovado</span>
                        ) : "Aprovar"}
                      </Button>
                      <Button
                        variant="outline"
                        className="!text-red-600 hover:!bg-red-50"
                        onClick={() => handleReject(volunteer.id)}
                      >
                        Recusar
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
        {currentList.length > PAGE_SIZE && (
          <div className="mt-5 flex items-center justify-center gap-2">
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
      </Card>

      {isModalOpen && (
        <Modal title={volunteerForm.id ? "Editar voluntário" : "Novo voluntário"} onClose={handleCloseModal}>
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
            <div className="flex gap-3 pt-2">
              <Button type="submit" className="flex-1">
                {volunteerForm.id ? "Salvar" : "Cadastrar"}
              </Button>
              <Button type="button" variant="outline" onClick={handleCloseModal}>
                Cancelar
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
