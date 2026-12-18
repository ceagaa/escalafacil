import { useState, useCallback, useMemo } from "react";
import {
  dayTheme,
  UNASSIGNED_LABEL,
  findActiveShiftId,
  buildAssignmentMessage,
  buildDaySummary,
} from "../utils/helpers";
import { LiveNowBadge } from "./UI";
import CopyButton from "./CopyButton";
import ActionMenu from "./ActionMenu";
import { WhatsAppIconLink, ResponsibleNames } from "./WhatsApp";
import { useKeyboardShortcut } from "../hooks/useKeyboardShortcut";
import ConfirmModal from "./ConfirmModal";
import type { AllocateModalState, ScheduleBlock, Shift, ShiftEditorState, Volunteer } from "../types";

const CONGRESSO_DAYS = ["Sexta-feira", "Sábado", "Domingo"];

interface EventDay {
  label: string;
  date: string;
}

function getEventDays(eventType?: string | null, dataEvento?: string | null): EventDay[] {
  if (eventType === "congresso_regional") {
    if (!dataEvento) return CONGRESSO_DAYS.map((day) => ({ label: day, date: "" }));
    const base = new Date(dataEvento + "T12:00:00");
    return CONGRESSO_DAYS.map((day, i) => {
      const d = new Date(base);
      d.setDate(d.getDate() + i);
      return {
        label: day,
        date: d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
      };
    });
  }
  if (!dataEvento) return [{ label: "Dia do Evento", date: "" }];
  const d = new Date(dataEvento + "T12:00:00");
  return [{
    label: d.toLocaleDateString("pt-BR", { weekday: "long" }),
    date: d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }),
  }];
}

/** Iniciais do nome para o avatar de 24px da linha de voluntário. */
function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
}

/** "2 de 2 voluntários escalados" (referência) / variações quando não há vagas definidas. */
function escaladosLabel(filled: number, total: number): string {
  if (total > 0) return `${filled} de ${total} voluntários escalados`;
  if (filled > 0) {
    return `${filled} voluntário${filled === 1 ? "" : "s"} escalado${filled === 1 ? "" : "s"}`;
  }
  return UNASSIGNED_LABEL;
}

interface DeleteModalState {
  blockId: string;
  shiftId: string;
  shift: Shift;
}

export interface ScheduleViewProps {
  activeDay: string;
  setActiveDay: (day: string) => void;
  dayCards: ScheduleBlock[];
  volunteers: Volunteer[];
  now: Date;
  onEditShift: (state: ShiftEditorState) => void;
  onCreateShift: (blockId?: string) => void;
  onDeleteShift: (blockId: string, shiftId: string) => void;
  onAllocateVolunteers: (state: AllocateModalState) => void;
  departmentName?: string;
  /** Slug do departamento — usado para montar o link público da escala. */
  departmentSlug?: string;
  eventType?: string | null;
  dataEvento?: string | null;
}

export default function ScheduleView({
  activeDay,
  setActiveDay,
  dayCards,
  volunteers,
  now,
  onEditShift,
  onCreateShift,
  onDeleteShift,
  onAllocateVolunteers,
  departmentName = "",
  departmentSlug = "",
  eventType,
  dataEvento,
}: ScheduleViewProps) {
  const [deleteModal, setDeleteModal] = useState<DeleteModalState | null>(null);
  // Aba de período (Manhã/Tarde) — mesmo segmented control dos voluntários.
  const [activePeriod, setActivePeriod] = useState<string | null>(null);

  const eventDays = useMemo(() => getEventDays(eventType, dataEvento), [eventType, dataEvento]);
  const isSingleDay = eventDays.length === 1;

  // Períodos existentes no dia ativo (ordem vem do schedule).
  const periods = useMemo(
    () => dayCards.map((block) => block.period).filter((period, index, list) => list.indexOf(period) === index),
    [dayCards]
  );
  // Mantém a escolha entre trocas de dia; se o dia novo não tiver o período,
  // volta para o primeiro.
  const effectivePeriod =
    activePeriod && periods.includes(activePeriod) ? activePeriod : periods[0] || "";
  const visibleBlocks = useMemo(
    () => dayCards.filter((block) => block.period === effectivePeriod),
    [dayCards, effectivePeriod]
  );

  // Lookup O(1) por voluntário — evita `find` aninhado por turno (era O(n²)).
  const volunteerById = useMemo(
    () => new Map(volunteers.map((volunteer) => [volunteer.id, volunteer])),
    [volunteers]
  );

  // Em evento de dia único o dia real é o do evento, não o `activeDay` do App.
  const effectiveDay = isSingleDay ? eventDays[0]?.label || "" : activeDay;
  // Turno em curso agora — reconhece "Dia do Evento" (assembleia) via dataEvento.
  const activeShiftId = useMemo(
    () => findActiveShiftId(dayCards, effectiveDay, now, dataEvento),
    [dayCards, effectiveDay, now, dataEvento]
  );

  const daySummary = useMemo(
    () => buildDaySummary(dayCards, effectiveDay, volunteers, departmentName),
    [dayCards, effectiveDay, volunteers, departmentName]
  );

  // Link público da escala (mesmo endereço compartilhado no Dashboard e na conta).
  const scaleLink = departmentSlug
    ? `${window.location.origin}/${departmentSlug}/escala`
    : "";
  // Compartilhar copia só o link da escala pública (colar direto no WhatsApp);
  // sem slug, cai para o resumo do dia para o botão nunca ficar vazio.
  const shareValue = scaleLink || daySummary;

  const handleNewShift = useCallback(() => {
    // Cria no primeiro bloco do período visível.
    onCreateShift(visibleBlocks[0]?.id ?? dayCards[0]?.id);
  }, [onCreateShift, visibleBlocks, dayCards]);

  useKeyboardShortcut("n", handleNewShift, { ctrl: true });

  function handleConfirmDelete() {
    if (deleteModal) {
      onDeleteShift(deleteModal.blockId, deleteModal.shiftId);
      setDeleteModal(null);
    }
  }

  return (
    <div className="ap-schedule-view mx-auto w-full max-w-3xl pb-[calc(10rem_+_env(safe-area-inset-bottom))] md:pb-4">
      {/*
        Ações rápidas — referência "Bottom Action Bar":
        fixa acima da navegação no mobile (com folga e safe-area, para não
        encostar no menu do rodapé), linha alinhada à direita no desktop.
      */}
      <div className="fixed inset-x-0 bottom-[calc(76px_+_env(safe-area-inset-bottom))] z-10 px-4 pb-2 md:static md:z-auto md:px-0 md:pb-0">
        <div className="mx-auto flex max-w-md gap-2 md:mx-0 md:max-w-none md:justify-end md:gap-3">
          <CopyButton
            value={shareValue}
            label="Compartilhar"
            copiedLabel={scaleLink ? "Link da escala copiado!" : "Resumo copiado!"}
            ariaLabel={
              scaleLink
                ? "Copiar link da escala pública"
                : "Copiar resumo do dia para compartilhar"
            }
            className="ef-btn ef-btn-secondary flex-1 md:flex-none"
          />
          <button
            type="button"
            onClick={handleNewShift}
            className="ef-btn ef-btn-primary flex-1 md:flex-none"
          >
            <i className="fi fi-rr-plus" aria-hidden="true" />
            Nova escala
          </button>
        </div>
      </div>

      {/* Seletor de dia — pílulas em grade de 3 colunas (role=tablist) */}
      {!isSingleDay ? (
        <div role="tablist" aria-label="Dias do evento" className="mt-4 grid grid-cols-3 gap-2">
          {eventDays.map((day) => {
            const isActive = activeDay === day.label;
            return (
              <button
                key={day.label}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveDay(day.label)}
                className={`flex min-w-0 flex-col items-center rounded-full px-3 py-2 tabular-nums transition-colors duration-state-change ease-state-change ${
                  isActive
                    ? "border border-[var(--ef-accent-strong)] bg-[var(--ef-secondary-container)] text-[var(--ef-on-secondary-container)]"
                    : "border border-[var(--ef-border)] bg-[var(--ef-tile)] text-[var(--ef-muted)] hover:bg-[var(--ef-tile-high)] hover:text-[var(--ef-text)]"
                }`}
              >
                <span className="text-sm font-semibold leading-5">
                  <span className="md:hidden">{day.label.replace("-feira", "").slice(0, 3)}</span>
                  <span className="hidden md:inline">{day.label.replace("-feira", "")}</span>
                </span>
                {day.date && (
                  <span className="text-xs leading-4 tabular-nums">{day.date}</span>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mt-4 inline-flex w-fit items-center gap-2 rounded-full border border-[var(--ef-accent-strong)] bg-[var(--ef-secondary-container)] px-4 py-2 text-sm font-semibold text-[var(--ef-on-secondary-container)]">
          <i className="fi fi-rr-calendar" aria-hidden="true" />
          <span>{eventDays[0]?.label}</span>
          {eventDays[0]?.date && (
            <span className="text-xs font-normal opacity-80">· {eventDays[0]?.date}</span>
          )}
        </div>
      )}

      {/* Período — abas Manhã/Tarde (segmented control, igual aos voluntários) */}
      {periods.length > 1 && (
        <div role="tablist" aria-label="Períodos do dia" className="ef-tabs mt-4">
          {periods.map((period) => {
            const isActive = period === effectivePeriod;
            const shiftCount = dayCards
              .filter((block) => block.period === period)
              .reduce((total, block) => total + block.shifts.length, 0);
            return (
              <button
                key={period}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActivePeriod(period)}
                className={`ef-tab ${isActive ? "is-active" : ""}`}
              >
                {period}
                <span className="ml-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--ef-secondary-container)] px-1.5 text-[11px] font-semibold leading-none tabular-nums text-[var(--ef-on-secondary-container)]">
                  {shiftCount}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {dayCards.length === 0 ? (
        <button
          type="button"
          onClick={() => onCreateShift()}
          className="group mt-6 flex w-full flex-col items-center justify-center rounded-card border-2 border-dashed border-[var(--ef-border)] py-12 text-center transition hover:border-[var(--ef-accent)] hover:bg-[var(--ef-accent-soft)]"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--ef-hover)] transition group-hover:bg-[var(--ef-accent-soft)]">
            <i className="fi fi-rr-calendar-plus text-2xl text-[var(--ef-faint)] transition group-hover:text-[var(--ef-accent-strong)]" />
          </div>
          <p className="mt-4 text-base font-semibold text-[var(--ef-text-2)] transition group-hover:text-[var(--ef-text)]">Criar Escala</p>
          <p className="mt-1 text-sm text-[var(--ef-muted)]">Clique para criar o primeiro turno</p>
        </button>
      ) : (
        <div className="mt-6 flex flex-col gap-6">
          {visibleBlocks.map((block) => {
            const theme = dayTheme[block.day] || dayTheme["Sexta-feira"];

            return (
              <section
                key={block.id}
                className="flex flex-col gap-3"
                aria-labelledby={`periodo-${block.id}`}
              >
                {/* Cabeçalho do período: título + contagem de turnos + responsável */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 id={`periodo-${block.id}`} className="ef-h3">
                      {block.period}
                    </h2>
                    <span className="rounded-full bg-[var(--ef-tile)] px-2 py-0.5 text-[11px] font-semibold leading-[14px] tracking-[0.4px] tabular-nums text-[var(--ef-muted)]">
                      {block.shifts.length} turno{block.shifts.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  {block.responsible && (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs leading-4 text-[var(--ef-muted)]">
                      <span>Resp.:</span>
                      <ResponsibleNames responsible={block.responsible} />
                    </div>
                  )}
                </div>

                {block.shifts.map((shift) => {
                  const selectedVolunteers = shift.volunteerIds
                    .map((id) => volunteerById.get(id))
                    .filter((volunteer): volunteer is Volunteer => Boolean(volunteer));
                  const current = shift.id === activeShiftId;
                  const totalSlots = shift.vagas || 0;
                  const filledSlots = selectedVolunteers.length + (shift.manualNames?.length || 0);
                  const hasAssignments = filledSlots > 0;

                  return (
                    <article key={shift.id} className="flex items-stretch gap-3">
                      {/* Coluna de horário (timeline) */}
                      <div className="flex w-14 shrink-0 flex-col items-end pt-3 tabular-nums">
                        <span className="text-sm font-semibold leading-5 text-[var(--ef-text)]">
                          {shift.start}
                        </span>
                        <span className="text-xs leading-4 text-[var(--ef-muted)]">
                          {shift.end}
                        </span>
                      </div>

                      {/* Card do turno */}
                      <div
                        className={`flex min-w-0 flex-1 flex-col gap-3 rounded-card bg-[var(--ef-card)] p-3 transition-colors duration-state-change ${
                          current ? "border-2" : "border border-[var(--ef-border)]"
                        }`}
                        style={current ? { borderColor: theme.color } : undefined}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 flex-col gap-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-semibold uppercase leading-[14px] tracking-[0.4px] text-[var(--ef-accent-strong)]">
                                {shift.description?.trim() || "Turno"}
                              </span>
                              {current && (
                                <LiveNowBadge color={theme.color} backgroundColor={theme.soft} />
                              )}
                            </div>
                            <span className="text-xs leading-4 text-[var(--ef-muted)]">
                              {escaladosLabel(filledSlots, totalSlots)}
                            </span>
                          </div>

                          <ActionMenu
                            label={`Opções do turno ${shift.start} até ${shift.end}`}
                            items={[
                              {
                                label: "Alocar voluntários",
                                iconClass: "fi fi-rr-user-add text-xs",
                                ariaLabel: "Alocar voluntários",
                                onSelect: () =>
                                  onAllocateVolunteers({ blockId: block.id, shiftId: shift.id, block, shift }),
                              },
                              {
                                label: "Editar turno",
                                iconClass: "fi fi-rr-pencil text-xs",
                                ariaLabel: "Editar turno",
                                onSelect: () => onEditShift({ blockId: block.id, shiftId: shift.id }),
                              },
                              {
                                label: "Excluir turno",
                                iconClass: "fi fi-rr-trash text-xs",
                                danger: true,
                                ariaLabel: "Excluir turno",
                                onSelect: () =>
                                  setDeleteModal({ blockId: block.id, shiftId: shift.id, shift }),
                              },
                            ]}
                          />
                        </div>

                        {/* Linhas de voluntários (surface-container, raio 10px) */}
                        <div className="flex flex-col gap-2">
                          {selectedVolunteers.map((volunteer) => (
                            <div
                              key={volunteer.id}
                              className="flex items-center justify-between gap-3 rounded-row bg-[var(--ef-tile)] px-3 py-2"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="ef-avatar ef-avatar-sm" aria-hidden="true">
                                  {initialsOf(volunteer.name)}
                                </span>
                                <span className="truncate text-sm font-medium leading-5 text-[var(--ef-text)]">
                                  {volunteer.name}
                                </span>
                              </div>
                              <WhatsAppIconLink
                                phone={volunteer.phone}
                                label={volunteer.name}
                                compact
                                text={buildAssignmentMessage(
                                  volunteer,
                                  {
                                    day: block.day,
                                    period: block.period,
                                    start: shift.start,
                                    end: shift.end,
                                  },
                                  departmentName
                                )}
                              />
                            </div>
                          ))}

                          {(shift.manualNames || []).map((name) => (
                            <div
                              key={name}
                              className="flex items-center justify-between gap-3 rounded-row bg-[var(--ef-tile)] px-3 py-2"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="ef-avatar ef-avatar-sm" aria-hidden="true">
                                  {initialsOf(name)}
                                </span>
                                <span className="truncate text-sm font-medium leading-5 text-[var(--ef-text)]">
                                  {name}
                                </span>
                              </div>
                              <span className="ef-badge ef-badge-warn shrink-0">Avulso</span>
                            </div>
                          ))}

                          {!hasAssignments && (
                            <button
                              type="button"
                              onClick={() =>
                                onAllocateVolunteers({ blockId: block.id, shiftId: shift.id, block, shift })
                              }
                              className="flex w-full items-center justify-center gap-2 rounded-row border border-dashed border-[var(--ef-border)] bg-[var(--ef-tile)] px-3 py-2 text-sm font-medium text-[var(--ef-muted)] transition-colors hover:border-[var(--ef-accent)] hover:text-[var(--ef-accent-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ef-focus)]"
                            >
                              <i className="fi fi-rr-user-add text-xs" aria-hidden="true" />
                              Designar voluntário disponível
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}

                {/* Período sem turnos: aviso clicável que abre a criação (mesmo destino do "Nova escala"). */}
                {block.shifts.length === 0 && (
                  <button
                    type="button"
                    onClick={() => onCreateShift(block.id)}
                    className="w-full rounded-card border border-dashed border-[var(--ef-border)] px-4 py-6 text-center text-sm text-[var(--ef-muted)] transition-colors hover:border-[var(--ef-accent)] hover:text-[var(--ef-text)]"
                  >
                    Clique aqui para criar o primeiro turno da {block.period}
                  </button>
                )}
              </section>
            );
          })}
        </div>
      )}

      {deleteModal && (
        <ConfirmModal
          title="Excluir Turno"
          message={`Tem certeza que deseja excluir o turno de ${deleteModal.shift.start} até ${deleteModal.shift.end}? Esta ação não pode ser desfeita.`}
          confirmLabel="Excluir"
          cancelLabel="Cancelar"
          danger
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteModal(null)}
        />
      )}
    </div>
  );
}
