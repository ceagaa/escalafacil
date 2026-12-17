import { useEffect, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { apiGet, ApiError } from "../services/api";
import { formatEventoNome, dayTheme, isShiftHappeningNow, sortScheduleBlocks, sortShifts } from "../utils/helpers";
import { eventDayDateLabel, weekdayNameFromIso } from "../utils/date";
import { LiveNowBadge } from "../components/UI";
import type { DepartmentRef, Evento } from "../types";

interface PublicShift {
  id: string;
  start: string;
  end: string;
  description: string;
  volunteers: string[];
  manualNames: (string | null)[];
}

interface PublicBlock {
  id: string;
  day: string;
  period: string;
  responsible: string | null;
  accent: string | null;
  shifts: PublicShift[];
}

interface DbBlock {
  id: string;
  day: string;
  period: string;
  responsible?: string | null;
  accent?: string | null;
}

interface DbShiftRow {
  id: string;
  block_id: string;
  start_time: string;
  end_time: string;
  description?: string | null;
}

interface DbAssignedRow {
  shift_id: string;
  volunteer_id: string | null;
  manual_name: string | null;
}

const PERIOD_PILL_CLASS =
  "rounded-full bg-[var(--ef-tile)] px-2 py-0.5 text-[11px] font-semibold tracking-[0.4px] text-[var(--ef-text-2)] tabular-nums";

export default function PublicEscala() {
  const { slug } = useParams<{ slug: string }>();
  const [department, setDepartment] = useState<Pick<DepartmentRef, "id" | "name"> | null>(null);
  const [evento, setEvento] = useState<Evento | null>(null);
  const [schedule, setSchedule] = useState<PublicBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  // Relógio do navegador: reavalia a cada 30s para o badge "Agora" entrar/sair
  // sozinho quando o turno começa ou termina.
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      let dept: Pick<DepartmentRef, "id" | "name"> | null = null;
      try {
        dept = await apiGet<Pick<DepartmentRef, "id" | "name">>(
          `/api/public/departments/${encodeURIComponent(slug || "")}`
        );
      } catch (err) {
        if (!(err instanceof ApiError && err.status === 404)) {
          console.warn("Falha ao carregar o departamento da escala:", err);
        }
        if (!cancelled) {
          setNotFound(true);
          setLoading(false);
        }
        return;
      }

      if (!dept) {
        if (!cancelled) {
          setNotFound(true);
          setLoading(false);
        }
        return;
      }

      type SchedulePayload = {
        blocks: DbBlock[];
        shifts: DbShiftRow[];
        assignments: DbAssignedRow[];
        volunteers: { id: string; name: string; active?: boolean | null }[];
      };

      let payload: SchedulePayload;
      try {
        payload = await apiGet<SchedulePayload>(
          `/api/public/departments/${encodeURIComponent(dept.id)}/schedule`
        );
      } catch {
        if (!cancelled) {
          setLoadError("Não foi possível carregar a escala deste departamento.");
          setLoading(false);
        }
        return;
      }

      if (cancelled) return;

      const blocks: DbBlock[] = Array.isArray(payload?.blocks) ? payload.blocks : [];
      const shifts: DbShiftRow[] = Array.isArray(payload?.shifts) ? payload.shifts : [];
      const assigned: DbAssignedRow[] = Array.isArray(payload?.assignments) ? payload.assignments : [];
      // Todos os designados aparecem, inclusive quem ainda está na fila de
      // aprovação — o coordenador já os escalou explicitamente neste turno.
      const volunteers: { id: string; name: string; active?: boolean | null }[] = Array.isArray(
        payload?.volunteers
      )
        ? payload.volunteers
        : [];

      const volunteerNameById = new Map(
        volunteers.map((volunteer) => [String(volunteer.id), volunteer.name])
      );

      const grouped: PublicBlock[] = sortScheduleBlocks(blocks).map((block) => ({
        id: block.id,
        day: block.day,
        period: block.period,
        responsible: block.responsible ?? null,
        accent: block.accent ?? null,
        shifts: sortShifts(shifts.filter((shift) => shift.block_id === block.id)).map((shift) => ({
          id: shift.id,
          start: shift.start_time,
          end: shift.end_time,
          description: shift.description || "",
          volunteers: assigned
            .filter((item) => item.shift_id === shift.id && item.volunteer_id)
            .map((item) => volunteerNameById.get(String(item.volunteer_id)))
            .filter((name): name is string => Boolean(name)),
          manualNames: assigned
            .filter((item) => item.shift_id === shift.id && item.manual_name)
            .map((item) => item.manual_name),
        })),
      }));

      // Evento vinculado (nome/data) para o cabeçalho — não bloqueia a escala.
      try {
        const eventoId = await apiGet<string | null>(
          `/api/public/departments/${encodeURIComponent(dept.id)}/links`
        );
        if (!cancelled && eventoId) {
          const eventoData = await apiGet<Evento | null>(
            `/api/public/eventos?id=${encodeURIComponent(eventoId)}`
          );
          if (!cancelled && eventoData?.tipo) setEvento(eventoData);
        }
      } catch {
        // Sem evento vinculado — cabeçalho segue só com o departamento.
      }

      setDepartment(dept);
      setSchedule(grouped);
      setLoading(false);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--ef-bg)]">
        <div className="text-sm text-[var(--ef-muted)]">Carregando escala...</div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--ef-bg)] px-4">
        <div className="ef-card w-full max-w-md p-8 text-center">
          <div className="ef-empty-icon mx-auto !bg-[var(--ef-hover)] text-3xl">
            <i className="fi fi-rr-link-slash" />
          </div>
          <h1 className="ef-h2 mt-4">Departamento não encontrado</h1>
          <p className="mt-2 text-sm text-[var(--ef-muted)]">Verifique o link e tente novamente.</p>
        </div>
      </div>
    );
  }

  // Dias na ordem em que vieram do `grouped` (já ordenado por dia e período).
  // "Dia do Evento" só vale quando é o único dia (assembleias); em congressos
  // os dias da programação são Sexta/Sábado/Domingo — blocos legados de
  // "Dia do Evento" (departamento reaproveitado) não entram na escala pública.
  const allDays = Array.from(new Set(schedule.map((block) => block.day)));
  const days = allDays.length > 1 ? allDays.filter((day) => day !== "Dia do Evento") : allDays;

  const normalizedQuery = query.trim().toLowerCase();

  function shiftMatchesQuery(shift: PublicShift): boolean {
    if (!normalizedQuery) return true;
    const names = [...shift.volunteers, ...shift.manualNames]
      .filter((name): name is string => Boolean(name))
      .join(" ")
      .toLowerCase();
    return names.includes(normalizedQuery);
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col">
      {/* Compact Public Header */}
      <header
        className="sticky top-0 z-20 flex flex-col gap-3 border-b border-[var(--ef-border)] px-4 py-3 backdrop-blur-sm"
        style={{ background: "color-mix(in srgb, var(--ef-bg) 95%, transparent)" }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-tile bg-[var(--ef-secondary-container)] text-[var(--ef-on-secondary-container)]"
              aria-hidden="true"
            >
              <i className="fi fi-rr-calendar text-xl" />
            </span>
            <div className="flex min-w-0 flex-col">
              <h1 className="truncate font-display text-headline-md text-[var(--ef-text)]">
                Escala Geral{department?.name ? ` · ${department.name}` : ""}
              </h1>
              {evento && (
                <p className="truncate text-xs leading-4 text-[var(--ef-text-2)]">
                  {formatEventoNome(evento)}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Find Your Shift Search */}
        <div className="relative flex items-center">
          <i
            className="fi fi-rr-search pointer-events-none absolute left-3 text-[var(--ef-text-2)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Encontre seu nome na escala..."
            aria-label="Encontre seu nome na escala"
            className="ef-input !min-h-[38px] !py-2 !pl-10 !pr-3 text-sm"
          />
        </div>
      </header>

      {/* Main Read-Only Schedule */}
      <main className="flex flex-col gap-6 px-4 py-4">
        {loadError && (
          <div className="ef-alert ef-alert-danger" role="alert">
            {loadError}
          </div>
        )}

        {days.map((day): ReactNode => {
          const blocks = schedule.filter((block) => block.day === day);
          if (blocks.length === 0) return null;
          // Assembleias usam "Dia do Evento"; mostramos o dia da semana real.
          const dayLabel =
            day === "Dia do Evento" ? weekdayNameFromIso(evento?.data_evento) || day : day;
          const dateLabel = eventDayDateLabel(day, evento?.data_evento);
          const dayHasShifts = blocks.some((block) => block.shifts.length > 0);
          // Congresso: sexta/sábado/domingo ganam cada um a sua cor (tema do dia).
          const theme = dayTheme[day] || dayTheme["Dia do Evento"];

          if (!dayHasShifts) {
            // Dia ainda sem nenhuma designação publicada.
            return (
              <section key={day} className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-title-md" style={{ color: theme.color }}>
                    {dayLabel}
                    {dateLabel && <span> · {dateLabel}</span>}
                  </h2>
                  <span className={PERIOD_PILL_CLASS}>Em breve</span>
                </div>
                <div className="ef-card p-4 text-center">
                  <p className="text-xs leading-4 text-[var(--ef-text-2)]">
                    Nenhuma designação publicada para {dayLabel.toLowerCase()} ainda.
                  </p>
                </div>
              </section>
            );
          }

          return (
            <section key={day} className="flex flex-col gap-3">
              {blocks.map((block, blockIndex) => {
                const visibleShifts = block.shifts.filter(shiftMatchesQuery);
                return (
                  <div key={block.id} className="flex flex-col gap-3">
                    {blockIndex === 0 ? (
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display text-title-md" style={{ color: theme.color }}>
                          {dayLabel}
                          {dateLabel && <span> · {dateLabel}</span>}
                        </h2>
                        <span className={`ef-shift-period ${PERIOD_PILL_CLASS}`}>
                          {block.period}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className={`ef-shift-period ${PERIOD_PILL_CLASS}`}>
                          {block.period}
                        </span>
                        <span className="h-px flex-1 bg-[var(--ef-border)]" aria-hidden="true" />
                      </div>
                    )}

                    {visibleShifts.map((shift) => {
                      const live = isShiftHappeningNow(block.day, shift, now, evento?.data_evento);
                      const names = [
                        ...shift.volunteers,
                        ...shift.manualNames.map((name) => name + " (Avulso)"),
                      ];
                      return (
                        <article
                          key={shift.id}
                          className="ef-card flex flex-col gap-3 p-3"
                          data-names={names.join(" ").toLowerCase()}
                          style={
                            live
                              ? {
                                  borderColor: "var(--ef-accent)",
                                  background: "var(--ef-accent-soft)",
                                }
                              : undefined
                          }
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-title-md font-semibold tabular-nums text-[var(--ef-text)]">
                              {shift.start} – {shift.end}
                            </p>
                            <div className="flex items-center gap-2">
                              {live && (
                                <LiveNowBadge
                                  color={theme.color}
                                  backgroundColor={theme.soft}
                                />
                              )}
                              {shift.description && (
                                <span className={PERIOD_PILL_CLASS}>{shift.description}</span>
                              )}
                            </div>
                          </div>
                          {names.length > 0 ? (
                            <div className="flex flex-wrap gap-2">
                              {names.map((name) => (
                                <span
                                  key={name}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ef-secondary-container)] px-3 py-1 text-[var(--ef-on-secondary-container)]"
                                >
                                  <span
                                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ef-accent)]"
                                    aria-hidden="true"
                                  />
                                  <span className="text-sm font-semibold leading-5">{name}</span>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs leading-4 text-[var(--ef-muted)]">
                              Aguardando escala
                            </p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                );
              })}
            </section>
          );
        })}
      </main>
    </div>
  );
}
