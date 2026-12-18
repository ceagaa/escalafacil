import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useEvent } from "../context/EventContext";
import { formatEventoDate, formatEventoNome } from "../utils/helpers";

/**
 * Linha de contexto do cabeçalho (design system): evento · departamento em
 * uma linha compacta com chevron. Ao tocar, abre um popover na ordem
 * Evento (nome + data) → Departamento em uso (com a troca e a lista de
 * alternativos quando há mais de um) → ação "Trocar evento" por último.
 */
export default function ActiveContextBar() {
  const navigate = useNavigate();
  const { activeEvent, clearEvent } = useEvent();
  const { activeDepartment, departments, selectDepartment } = useAuth();
  const [open, setOpen] = useState(false);
  const [showDepartmentList, setShowDepartmentList] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const activeDepartmentId = activeDepartment?.department?.id || activeDepartment?.id || null;
  const departmentName = activeDepartment?.department?.name || "";
  const eventLabel = activeEvent ? formatEventoNome(activeEvent) : "";
  const eventDate = activeEvent ? formatEventoDate(activeEvent) : "";

  const selectableDepartments = departments
    .map((membership) => ({
      membership,
      id: membership?.department?.id || membership?.department_id || membership?.id || "",
      name: membership?.department?.name || "Departamento",
      role: membership?.role || "",
    }))
    .filter((item) => item.id && item.id !== activeDepartmentId);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!activeEvent) return null;

  return (
    <div className="relative mt-1" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Abrir contexto do evento"
        className="inline-flex max-w-full items-center gap-1 text-left text-[13px] leading-5 text-[var(--ef-text-2)] transition hover:text-[var(--ef-text)] duration-state-change"
      >
        {/* Nome completo do evento: quebra a linha em vez de truncar com
            reticências (tela inicial e tela Escala). */}
        <span className="min-w-0 break-words">
          {eventLabel}
          {departmentName && (
            <>
              <span className="text-[var(--ef-faint)]" aria-hidden="true"> · </span>
              <span className="font-semibold text-[var(--ef-accent-strong)]">{departmentName}</span>
            </>
          )}
        </span>
        <i
          className={`fi fi-rr-angle-small-down shrink-0 text-[var(--ef-accent-strong)] transition-transform duration-state-change ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Contexto do evento"
          className="ef-menu absolute left-0 top-full z-40 mt-2 w-[min(20rem,calc(100vw-32px))] p-2"
        >
          <div className="px-2 py-1.5">
            <span className="ef-eyebrow">Evento</span>
            {/* Nome completo: quebra a linha em vez de truncar com reticências. */}
            <p className="mt-1 break-words text-sm font-semibold leading-snug text-[var(--ef-text)]">{eventLabel}</p>
            {eventDate && (
              <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ef-muted)]">
                <i className="fi fi-rr-calendar" aria-hidden="true" />
                {eventDate}
              </p>
            )}
          </div>

          {departmentName && (
            <>
              <div className="ef-divider my-1" />

              <div className="px-2 py-1.5">
                <span className="ef-eyebrow">Departamento</span>
                <p className="mt-1 truncate text-sm font-semibold text-[var(--ef-text)]">{departmentName}</p>
              </div>

              {selectableDepartments.length > 0 && (
                <button
                  type="button"
                  aria-label="Trocar departamento"
                  aria-expanded={showDepartmentList}
                  onClick={() => setShowDepartmentList((current) => !current)}
                  className="ef-menu-item"
                >
                  <i className="fi fi-rr-exchange text-base text-[var(--ef-faint)]" aria-hidden="true" />
                  Trocar departamento
                  <i
                    className={`fi fi-rr-angle-small-down ml-auto text-[var(--ef-faint)] transition-transform duration-state-change ${showDepartmentList ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              )}

              {showDepartmentList &&
                selectableDepartments.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      selectDepartment(item.membership);
                      setOpen(false);
                      setShowDepartmentList(false);
                    }}
                    className="ef-menu-item"
                  >
                    <i className="fi fi-rr-building text-base text-[var(--ef-faint)]" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{item.name}</span>
                    {item.role && (
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--ef-faint)]">
                        {item.role}
                      </span>
                    )}
                  </button>
                ))}
            </>
          )}

          {/* Ação de trocar evento sempre por último no popover. */}
          <div className="ef-divider my-1" />
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              clearEvent();
              selectDepartment(null);
              navigate("/");
            }}
            className="ef-menu-item"
          >
            <i className="fi fi-rr-exchange text-base text-[var(--ef-faint)]" aria-hidden="true" />
            Trocar evento
          </button>
        </div>
      )}
    </div>
  );
}
