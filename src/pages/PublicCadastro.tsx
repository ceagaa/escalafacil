import { useState, useEffect, useMemo, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { apiGet, apiPost, ApiError } from "../services/api";
import {
  formatEventoDate,
  formatEventoNome,
  getAvailabilitySlots,
  isAssembleiaType,
} from "../utils/helpers";
import { eventDayDateLabel } from "../utils/date";
import { capitalizeFirst } from "../utils/text";
import type { AvailabilitySlot, DepartmentRef, Evento } from "../types";

function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `+${digits.slice(0, 2)} ${digits.slice(2)}`;
  return `+${digits.slice(0, 2)} ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function isValidPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 13;
}

function sanitizeInput(value: string): string {
  return String(value || "").trim().replace(/[<>]/g, "");
}

const SUBMISSION_KEY = "ap_public_submission_ts";
const RATE_LIMIT_MS = 30000;

function setMetaTag(property: string, content: string) {
  let tag = document.querySelector(`meta[property="${property}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute("property", property);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
}

interface DeptRef extends Pick<DepartmentRef, "id" | "name"> {}

/** Agrupa os slots por dia (turnos de congresso) ou num único bloco (assembleia). */
function groupSlots(slots: AvailabilitySlot[]): { key: string; day?: string; slots: AvailabilitySlot[] }[] {
  const groups: { key: string; day?: string; slots: AvailabilitySlot[] }[] = [];
  for (const slot of slots) {
    if (slot.day) {
      const last = groups[groups.length - 1];
      if (last && last.day === slot.day) {
        last.slots.push(slot);
      } else {
        groups.push({ key: slot.day, day: slot.day, slots: [slot] });
      }
    } else {
      groups.push({ key: slot.id, slots: [slot] });
    }
  }
  return groups;
}

export default function PublicCadastro() {
  const { slug } = useParams<{ slug: string }>();
  const [department, setDepartment] = useState<DeptRef | null>(null);
  const [evento, setEvento] = useState<Evento | null>(null);
  const [loadingDept, setLoadingDept] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [name, setName] = useState("");
  const [congregation, setCongregation] = useState("");
  const [phone, setPhone] = useState("");
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const eventoTipo = evento?.tipo ?? null;
  const slots = getAvailabilitySlots(eventoTipo);
  const assembleia = isAssembleiaType(eventoTipo);
  const slotGroups = useMemo(() => groupSlots(slots), [slots]);

  useEffect(() => {
    let cancelled = false;

    async function fetchDept() {
      try {
        const data = await apiGet<DeptRef>(
          `/api/public/departments/${encodeURIComponent(slug || "")}`
        );

        if (cancelled) return;

        if (!data) {
          setNotFound(true);
          return;
        }

        setDepartment(data);
        document.title = `Seja Voluntário — ${data.name}`;
        setMetaTag("og:title", `Seja Voluntário — ${data.name}`);
        setMetaTag("og:description", `Cadastre-se como voluntário no departamento ${data.name}. Participação em escalas de eventos sazonais.`);
        setMetaTag("og:image", window.location.origin + "/og-image.png");
        setMetaTag("og:url", window.location.href);

        // Evento mais recente vinculado ao departamento (para as opções de
        // disponibilidade); erros aqui não bloqueiam o cadastro.
        try {
          const eventoId = await apiGet<string | null>(
            `/api/public/departments/${encodeURIComponent(data.id)}/links`
          );
          if (!cancelled && eventoId) {
            const eventoData = await apiGet<Evento | null>(
              `/api/public/eventos?id=${encodeURIComponent(eventoId)}`
            );
            if (!cancelled && eventoData?.tipo) setEvento(eventoData);
          }
        } catch {
          // Sem tipo de evento — slots caindo no padrão.
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          if (!cancelled) setNotFound(true);
          return;
        }
        console.warn("Falha ao carregar o departamento do cadastro.", err);
        if (!cancelled) setError("Não foi possível carregar este departamento. Tente recarregar a página.");
      } finally {
        if (!cancelled) setLoadingDept(false);
      }
    }

    fetchDept();
    return () => { cancelled = true; };
  }, [slug]);

  function toggleSlot(slotId: string) {
    setSelectedSlots((prev) =>
      prev.includes(slotId) ? prev.filter((s) => s !== slotId) : [...prev, slotId]
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!department) return;

    const trimmedName = capitalizeFirst(sanitizeInput(name));
    const trimmedCongregation = capitalizeFirst(sanitizeInput(congregation));
    const trimmedPhone = phone.trim();

    if (!trimmedName || !trimmedCongregation || !trimmedPhone) {
      setError("Preencha todos os campos obrigatórios.");
      return;
    }

    if (trimmedName.length > 120 || trimmedCongregation.length > 120) {
      setError("Campos excedem o tamanho máximo permitido.");
      return;
    }

    if (!isValidPhone(trimmedPhone)) {
      setError("Número de telefone inválido.");
      return;
    }

    const lastSubmission = parseInt(localStorage.getItem(SUBMISSION_KEY) || "0", 10);
    if (Date.now() - lastSubmission < RATE_LIMIT_MS) {
      setError("Aguarde alguns segundos antes de cadastrar novamente.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      // Cadastro anônimo — o Worker grava com active=0 (aprovação manual).
      await apiPost("/api/public/volunteers", {
        department_id: department.id,
        name: trimmedName,
        congregation: trimmedCongregation,
        phone: trimmedPhone,
        availability: selectedSlots,
      });
    } catch {
      setError("Erro ao realizar cadastro. Tente novamente.");
      setSubmitting(false);
      return;
    }

    // Só bloqueia o próximo envio depois de um cadastro realmente aceito.
    localStorage.setItem(SUBMISSION_KEY, String(Date.now()));
    setSubmitting(false);
    setSubmitted(true);
  }

  if (loadingDept) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--ef-bg)]">
        <div className="text-sm text-[var(--ef-muted)]">Carregando...</div>
      </div>
    );
  }

  if (notFound || !department) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--ef-bg)] px-4">
        <div className="ef-card w-full max-w-md p-8 text-center">
          <div className="ef-empty-icon mx-auto !bg-[var(--ef-hover)] text-3xl">
            <i className="fi fi-rr-link-slash" />
          </div>
          <h1 className="ef-h2 mt-4">Departamento não encontrado</h1>
          <p className="mt-2 text-sm text-[var(--ef-muted)]">
            {error || "Verifique o link e tente novamente."}
          </p>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--ef-bg)] px-4">
        <div className="ef-card w-full max-w-md p-8 text-center md:p-10">
          <div className="ef-empty-icon mx-auto !bg-[var(--ef-accent-soft)] !text-[var(--ef-accent-strong)] text-3xl">
            <i className="fi fi-rr-check-circle" />
          </div>
          <h1 className="ef-h2 mt-4">Cadastro recebido!</h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--ef-text-2)]">
            <span className="font-semibold text-[var(--ef-text)]">
              {capitalizeFirst(sanitizeInput(name))}
            </span>
            , a coordenação do departamento{" "}
            <span className="font-semibold text-[var(--ef-text)]">{department.name}</span>{" "}
            agradece sua ajuda valiosa! Em breve você receberá sua escala para o dia.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col">
      {/* Public Header */}
      <header className="flex flex-col items-center gap-2 px-4 pb-3 pt-6 text-center">
        <span
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--ef-secondary-container)] text-[var(--ef-on-secondary-container)]"
          aria-hidden="true"
        >
          <i className="fi fi-rr-hand-holding-heart text-2xl" />
        </span>
        <h1 className="font-display text-headline-lg text-[var(--ef-text)]">Seja um voluntário</h1>
        <p className="text-sm leading-5 text-[var(--ef-muted)]">
          Departamento{" "}
          <strong className="font-semibold text-[var(--ef-text)]">{department.name}</strong>
          {evento && (
            <>
              {" · "}
              <span>{formatEventoNome(evento)}</span>
            </>
          )}
        </p>
        {evento && formatEventoDate(evento) && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ef-border)] bg-[var(--ef-tile)] px-3 py-1 text-xs tabular-nums text-[var(--ef-text-2)]">
            <i className="fi fi-rr-calendar text-[var(--ef-accent-strong)]" aria-hidden="true" />
            <span>{formatEventoDate(evento)}</span>
          </span>
        )}
      </header>

      {/* Main Form */}
      <main className="flex-1 px-4 pb-28 pt-3">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 rounded-card border border-[var(--ef-border)] bg-[var(--ef-card)] p-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold leading-5 text-[var(--ef-text)]">
                Nome completo *
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(capitalizeFirst(e.target.value))}
                placeholder="Seu nome"
                className="ef-input"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold leading-5 text-[var(--ef-text)]">
                Congregação *
              </span>
              <input
                type="text"
                value={congregation}
                onChange={(e) => setCongregation(capitalizeFirst(e.target.value))}
                placeholder="Nome da congregação"
                className="ef-input"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold leading-5 text-[var(--ef-text)]">
                WhatsApp *
              </span>
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
                placeholder="+55 99999-9999"
                className="ef-input tabular-nums"
              />
            </label>
          </div>

          {/* Tactile Availability Matrix */}
          <section
            className="flex flex-col gap-3 rounded-card border border-[var(--ef-border)] bg-[var(--ef-card)] p-4"
            aria-labelledby="disponibilidade-title"
          >
            <div className="flex flex-col gap-1">
              <h2
                id="disponibilidade-title"
                className="font-display text-title-md text-[var(--ef-text)]"
              >
                Sua disponibilidade
              </h2>
              <p className="text-xs leading-4 text-[var(--ef-muted)]">
                {assembleia
                  ? "Você pode selecionar um ou os dois períodos"
                  : "Toque nos turnos em que você pode ajudar."}
              </p>
            </div>

            <div className="flex flex-col gap-3">
              {slotGroups.map((group) => {
                const dateLabel = group.day
                  ? eventDayDateLabel(group.day, evento?.data_evento).slice(0, 5)
                  : "";
                return (
                  <div key={group.key} className="flex flex-col gap-1">
                    {group.day && (
                      <span className="text-[11px] font-semibold uppercase leading-[14px] tracking-[0.4px] text-[var(--ef-text-2)]">
                        <span>{group.day}</span>
                        {dateLabel && ` · ${dateLabel}`}
                      </span>
                    )}
                    {/* Montado:2 turnos lado a lado; assembleia (1 período por
                        grupo) ocupa a largura toda. */}
                    <div
                      className={`grid gap-2 ${
                        group.slots.length > 1 ? "grid-cols-2" : "grid-cols-1"
                      }`}
                    >
                      {group.slots.map((slot) => {
                        const isSelected = selectedSlots.includes(slot.id);
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            onClick={() => toggleSlot(slot.id)}
                            aria-pressed={isSelected}
                            className={`flex items-center justify-between gap-2 rounded-full border px-3 py-2 text-left transition-colors ${
                              isSelected
                                ? "border-[var(--ef-accent)] bg-[var(--ef-secondary-container)] text-[var(--ef-on-secondary-container)]"
                                : "border-[var(--ef-border)] bg-[var(--ef-tile)] text-[var(--ef-text-2)] hover:bg-[var(--ef-hover)]"
                            }`}
                          >
                            <span className="text-sm font-semibold leading-5">
                              {slot.period || slot.label}
                            </span>
                            {isSelected ? (
                              <i
                                className="fi fi-rr-check-circle shrink-0 text-[18px]"
                                aria-hidden="true"
                              />
                            ) : (
                              <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                aria-hidden="true"
                                className="shrink-0 opacity-40"
                              >
                                <circle cx="12" cy="12" r="9" />
                              </svg>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {error && (
            <div role="alert" className="ef-alert ef-alert-danger">
              {error}
            </div>
          )}

          {/* Sticky Bottom Submit Bar */}
          <footer
            className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md px-4 py-3 backdrop-blur-md"
            style={{ background: "color-mix(in srgb, var(--ef-bg) 95%, transparent)" }}
          >
            <button
              type="submit"
              disabled={submitting}
              className="ef-btn ef-btn-primary w-full"
            >
              {submitting ? "Cadastrando..." : "Confirmar disponibilidade"}
              <i className="fi fi-rr-check" aria-hidden="true" />
            </button>
          </footer>
        </form>
      </main>
    </div>
  );
}
