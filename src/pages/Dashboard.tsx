import { useEffect, useState, useMemo, useCallback, useRef, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useEvent } from "../context/EventContext";
import { apiGet } from "../services/api";
import {
  createDepartment,
  claimDepartmentForEvento,
  getEventoDepartmentOwner,
} from "../services/departmentService";
import { linkDepartmentToEvento } from "../services/eventService";
import { formatEventoNome, formatEventoDate } from "../utils/helpers";
import { capitalizeFirst } from "../utils/text";
import ConfirmModal from "../components/ConfirmModal";
import { useModalDismiss } from "../hooks/useModalDismiss";
import ShareActions from "../components/ShareActions";
import CopyButton from "../components/CopyButton";
import { Skeleton, SkeletonStat } from "../components/Skeleton";
import {
  fetchEventDepartments,
  groupDepartments,
  ownerLabel,
} from "../services/dashboardDepartments";
import type { DepartmentMembership, DepartmentRecord, DeptStats } from "../types";

async function fetchDeptStats(departmentId: string, eventoTipo?: string | null): Promise<DeptStats> {
  const query = eventoTipo ? `?tipo=${encodeURIComponent(eventoTipo)}` : "";
  const stats = await apiGet<{ volunteers?: number; shifts?: number }>(
    `/api/departments/${encodeURIComponent(departmentId)}/volunteers/stats${query}`
  );
  return {
    volunteers: stats?.volunteers ?? 0,
    shifts: stats?.shifts ?? 0,
  };
}

interface ShiftCoverage {
  id: string;
  day: string;
  period: string;
  start: string;
  end: string;
  description: string;
  vagas: number;
  filled: number;
  open: number;
}

interface DeptCoverage {
  total: number;
  filled: number;
  open: number;
  /** Turnos com vagas definidas e quantos já estão com todas as vagas ocupadas. */
  shiftsTotal: number;
  shiftsFilled: number;
  /** Dias da escala com vagas, na ordem do evento (alimenta a mensagem de cobertura). */
  days: string[];
  openShifts: ShiftCoverage[];
}

interface DbCoverageShift {
  id: string;
  block_id: string;
  start_time: string;
  end_time: string;
  description?: string | null;
  vagas?: number | null;
}

const COVERAGE_DAY_ORDER = ["Sexta-feira", "Sábado", "Domingo", "Dia do Evento"];
const COVERAGE_PERIOD_ORDER = ["Manhã", "Tarde", "Noite"];

/**
 * Cobertura de vagas da escala: lê a escala pública (somente leitura) e cruza
 * turnos x designações. Serve para os KPIs acionáveis do Resumo sem depender
 * de um endpoint novo no Worker.
 */
async function fetchDeptCoverage(departmentId: string, eventoTipo?: string | null): Promise<DeptCoverage> {
  const payload = await apiGet<{
    blocks?: { id: string; day: string; period: string }[];
    shifts?: DbCoverageShift[];
    assignments?: { shift_id: string; volunteer_id?: string | null; manual_name?: string | null }[];
  }>(`/api/public/departments/${encodeURIComponent(departmentId)}/schedule`);

  const eventDays = eventoTipo === "congresso_regional"
    ? ["Sexta-feira", "Sábado", "Domingo"]
    : ["Dia do Evento"];

  const blocks = new Map((payload?.blocks ?? []).map((block) => [block.id, block]));
  const assignedByShift = new Map<string, number>();
  for (const assignment of payload?.assignments ?? []) {
    assignedByShift.set(assignment.shift_id, (assignedByShift.get(assignment.shift_id) ?? 0) + 1);
  }

  let total = 0;
  let filledTotal = 0;
  let shiftsTotal = 0;
  let shiftsFilled = 0;
  const coveredDays = new Set<string>();
  const openShifts: ShiftCoverage[] = [];

  for (const shift of payload?.shifts ?? []) {
    const block = blocks.get(shift.block_id);
    if (!block || !eventDays.includes(block.day)) continue;

    const vagas = Math.max(0, Number(shift.vagas ?? 0));
    const filled = assignedByShift.get(shift.id) ?? 0;
    total += vagas;
    filledTotal += Math.min(filled, vagas);

    if (vagas > 0) {
      shiftsTotal += 1;
      if (filled >= vagas) shiftsFilled += 1;
      coveredDays.add(block.day);
    }

    const open = Math.max(0, vagas - filled);
    if (open > 0) {
      openShifts.push({
        id: shift.id,
        day: block.day,
        period: block.period,
        start: shift.start_time,
        end: shift.end_time,
        description: shift.description || "",
        vagas,
        filled,
        open,
      });
    }
  }

  const dayRank = (day: string) => {
    const index = COVERAGE_DAY_ORDER.indexOf(day);
    return index === -1 ? COVERAGE_DAY_ORDER.length : index;
  };
  const periodRank = (period: string) => {
    const index = COVERAGE_PERIOD_ORDER.indexOf(period);
    return index === -1 ? COVERAGE_PERIOD_ORDER.length : index;
  };
  openShifts.sort((a, b) => {
    const byDay = dayRank(a.day) - dayRank(b.day);
    if (byDay !== 0) return byDay;
    const byPeriod = periodRank(a.period) - periodRank(b.period);
    if (byPeriod !== 0) return byPeriod;
    return a.start.localeCompare(b.start);
  });

  return {
    total,
    filled: filledTotal,
    open: total - filledTotal,
    shiftsTotal,
    shiftsFilled,
    days: [...coveredDays].sort((a, b) => dayRank(a) - dayRank(b)),
    openShifts,
  };
}


/** Monta a membership otimista que a Navbar lê (`activeDepartment.department.*`). */
function buildOptimisticMembership(dept: DepartmentRecord, eventoId: string | null, userId: string): DepartmentMembership {
  const departmentId = dept.id || dept.department_id || "";
  return {
    id: departmentId,
    department_id: departmentId,
    evento_id: eventoId,
    user_id: userId,
    role: "coordenador",
    departments: dept,
    department: dept,
  };
}


/**
 * Garante que os departamentos coordenados pelo usuário estejam na lista,
 * marcando-os mesmo quando a consulta principal não os trouxe (ou não trouxe
 * o coordenador). Preserva os registros já existentes.
 */
export function mergeCoordinated(
  list: DepartmentRecord[],
  coordinatedIds: string[] | null | undefined,
  userId: string
): DepartmentRecord[] {
  if (!coordinatedIds || coordinatedIds.length === 0) return list;
  const byId = new Map(list.map((dept) => [dept.id, dept]));
  for (const id of coordinatedIds) {
    const existing = byId.get(id);
    if (existing) {
      byId.set(id, { ...existing, coordenador_id: existing.coordenador_id || userId, ownerId: existing.ownerId || userId });
    } else {
      byId.set(id, { id, name: "Departamento", slug: "", coordenador_id: userId, ownerId: userId, ownerName: null });
    }
  }
  return [...byId.values()];
}

type CardVariant = "mine" | "taken" | "available";

const CARD_BADGE_CLASS: Record<CardVariant, string> = {
  mine: "ef-badge-accent",
  taken: "ef-badge-warn",
  available: "ef-badge-neutral",
};

const CARD_BADGE_LABEL: Record<CardVariant, string> = {
  mine: "Coordenando",
  taken: "Ocupado",
  available: "Disponível",
};

const CARD_ICON_CLASS: Record<CardVariant, string> = {
  mine: "ef-icon-tile",
  taken: "ef-icon-tile !bg-[var(--ef-warn-soft)] !text-[var(--ef-warn-ink)]",
  available: "ef-icon-tile",
};

interface DepartmentCardProps {
  name: string;
  variant: CardVariant;
  ownerName?: string | null;
  disabled?: boolean;
  onSelect: () => void;
}

/**
 * Card de departamento na tela de escolha.
 *
 * - mine      -> entra no painel direto, sem confirmação.
 * - available -> abre a confirmação de assumir.
 * - taken     -> fica inerte e mostra QUEM coordena, para o usuário não
 *                descobrir a ocupação só depois de tentar assumir.
 */
function DepartmentCard({ name, variant, ownerName, disabled, onSelect }: DepartmentCardProps) {
  const interactive = variant !== "taken";
  const hasOwnerName = Boolean(ownerName && ownerName !== "Coordenador");
  const hint = {
    mine: "Você já está coordenando este departamento.",
    taken: hasOwnerName ? "Coordenador: " + ownerName + "." : "Já possui um coordenador neste evento.",
    available: "Ao assumir, você será o coordenador deste departamento.",
  }[variant];
  const cardClass = interactive
    ? "ef-card ef-card-hover"
    : "ef-card cursor-not-allowed opacity-70";

  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled || !interactive}
      aria-label={name}
      title={variant === "taken" ? "Já coordenado por " + ownerName : undefined}
      className={"group flex flex-col gap-3 p-4 text-left transition disabled:opacity-60 " + cardClass}
    >
      <div className="flex items-center justify-between gap-3">
        <span className={CARD_ICON_CLASS[variant]} aria-hidden="true">
          <i className="fi fi-rr-building text-lg" />
        </span>
        <span className={"ef-badge " + CARD_BADGE_CLASS[variant]}>
          {CARD_BADGE_LABEL[variant]}
        </span>
      </div>
      <div>
        <p className="ef-h3">{name}</p>
        <p className="ef-meta mt-1">{hint}</p>
      </div>
    </button>
  );
}

interface DepartmentSectionProps {
  title: string;
  description?: string;
  departments: DepartmentRecord[];
  variant: CardVariant;
  disabled?: boolean;
  onSelect: (dept: DepartmentRecord) => void;
}

function DepartmentSection({ title, description, departments, variant, disabled, onSelect }: DepartmentSectionProps) {
  if (departments.length === 0) return null;
  return (
    <section className="space-y-3">
      <div>
        <h3 className="ef-eyebrow">
          {title} <span className="ml-1 font-semibold text-[var(--ef-faint)]">({departments.length})</span>
        </h3>
        {description && <p className="mt-1 text-xs text-[var(--ef-muted)]">{description}</p>}
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {departments.map((dept) => (
          <DepartmentCard
            key={dept.id}
            name={dept.name}
            variant={variant}
            ownerName={ownerLabel(dept)}
            disabled={disabled}
            onSelect={() => onSelect(dept)}
          />
        ))}
      </div>
    </section>
  );
}

interface ConfirmModalState {
  type: "claim" | "select";
  title: string;
  message: string;
  onConfirm: () => void;
}

interface DashboardProps {
  forcePicker?: boolean;
}

export default function Dashboard({ forcePicker = false }: DashboardProps) {
  const navigate = useNavigate();
  const { user, profile, departments, activeDepartment, selectDepartment, refreshSession, fetchCoordinatedDepartmentIds } = useAuth();
  const { activeEvent, eventoId } = useEvent();

  const [deptRecords, setDeptRecords] = useState<DepartmentRecord[]>([]);
  const [toast, setToast] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [deptStats, setDeptStats] = useState<DeptStats | null>(null);
  const [coverage, setCoverage] = useState<DeptCoverage | null>(null);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState | null>(null);
  const [showNewDeptModal, setShowNewDeptModal] = useState(false);
  const [newDeptName, setNewDeptName] = useState("");
  const [creatingDept, setCreatingDept] = useState(false);
  const [loading, setLoading] = useState(true);

  // Saída padrão do dialog: anima (120ms) antes de fechar. O submit roda
  // primeiro (mantém "Criando..." visível) e a animação acontece no sucesso.
  const { closing, dismiss } = useModalDismiss();
  const closeNewDeptModal = () => void dismiss(() => setShowNewDeptModal(false));

  const departmentId = activeDepartment?.department?.id || activeDepartment?.id || null;
  const grouped = useMemo(() => groupDepartments(deptRecords, user?.id), [deptRecords, user?.id]);
  const departmentSlug = activeDepartment?.department?.slug || "";
  const departmentName = activeDepartment?.department?.name || "";

  const activeDepartmentRef = useRef(activeDepartment);
  const userRef = useRef(user);
  const selectDepartmentRef = useRef(selectDepartment);
  useEffect(() => {
    activeDepartmentRef.current = activeDepartment;
    userRef.current = user;
    selectDepartmentRef.current = selectDepartment;
  }, [activeDepartment, user, selectDepartment]);

  useEffect(() => {
    if (!eventoId) {
      setDeptRecords([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    async function loadDepartments() {
      if (!eventoId) return;
      let list: DepartmentRecord[] = [];
      try {
        list = await fetchEventDepartments(eventoId);
      } catch (error) {
        console.warn("Falha ao carregar os departamentos do evento:", error);
      }

      if (cancelled) return;

      // Rede de segurança: lê direto de department_members quem o usuário
      // coordena neste evento. Se o join de departments falhar (RLS/cache de
      // schema), o departamento ainda é reconhecido — sem isso a tela e a
      // navbar ficavam vazias.
      const atualUser = userRef.current;
      if (atualUser?.id) {
        try {
          const coordenados = await fetchCoordinatedDepartmentIds(atualUser.id, eventoId);
          if (cancelled) return;
          list = mergeCoordinated(list, coordenados, atualUser.id);
        } catch (error) {
          console.warn("Falha ao verificar os departamentos coordenados:", error);
        }
      }

      if (cancelled) return;
      setDeptRecords(list);
      setLoading(false);

      // Auto-restore do departamento ativo, derivado do banco (department_members).
      // É o que garante que voltar ao MESMO evento caia direto no painel.
      // Na grade forçada (/departamentos) o auto-restore fica de fora para não
      // trocar o departamento ativo enquanto o usuário está só navegando.
      if (!atualUser?.id || forcePicker) return;
      const { mine } = groupDepartments(list, atualUser.id);
      const atual = activeDepartmentRef.current;
      const atualId = atual?.department?.id || atual?.department_id || atual?.id || null;
      if (mine.length === 1 && atualId !== mine[0].id) {
        selectDepartmentRef.current(buildOptimisticMembership(mine[0], eventoId, atualUser.id));
      }
    }
    loadDepartments().catch(() => {});
    return () => { cancelled = true; };
  }, [eventoId, forcePicker, fetchCoordinatedDepartmentIds]);

  const refreshDeptRecords = useCallback(async () => {
    if (!eventoId) return;
    try {
      let list = await fetchEventDepartments(eventoId);
      // O refresh em background precisa reaplicar o "meu departamento":
      // sem isto, um refresh posterior apagava o status "Coordenando" e o
      // card voltava a mostrar "Disponível" (bug de reabrir o mesmo evento).
      const atualUser = userRef.current;
      if (atualUser?.id) {
        try {
          const coordenados = await fetchCoordinatedDepartmentIds(atualUser.id, eventoId);
          list = mergeCoordinated(list, coordenados, atualUser.id);
        } catch (error) {
          console.warn("Falha ao verificar os departamentos coordenados:", error);
        }
      }
      setDeptRecords(list);
    } catch (error) {
      console.warn("Falha ao recarregar os departamentos do evento:", error);
    }
  }, [eventoId, fetchCoordinatedDepartmentIds]);

  useEffect(() => {
    if (!departmentId) { setDeptStats(null); setCoverage(null); return; }
    let cancelled = false;
    fetchDeptStats(departmentId, activeEvent?.tipo)
      .then((s) => { if (!cancelled) setDeptStats(s); })
      .catch(() => {});
    fetchDeptCoverage(departmentId, activeEvent?.tipo)
      .then((c) => { if (!cancelled) setCoverage(c); })
      .catch(() => { if (!cancelled) setCoverage(null); });
    return () => { cancelled = true; };
  }, [departmentId, activeEvent?.tipo]);

  // Sem evento ativo a tela de cards não existe: limpa o estado para não
  // reaproveitar registros do evento anterior ao trocar de evento.
  useEffect(() => {
    if (eventoId) return;
    setDeptRecords([]);
    setDeptStats(null);
    setCoverage(null);
    setLoading(false);
  }, [eventoId]);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3500);
  }

  function readErrMessage(err: unknown, fallback: string): string {
    if (err && typeof err === "object" && "message" in err && typeof (err as { message?: unknown }).message === "string") {
      return (err as { message: string }).message;
    }
    return fallback;
  }

  function handleCardClick(record: DepartmentRecord) {
    if (!record) return;

    // Já é meu: entra direto no painel, sem perguntar.
    // (Não existe rota /dashboard/departamento/:id — o "painel" é o activeDepartment.)
    if (record.coordenador_id === user?.id) {
      const membership = departments.find(
        (m) => m?.department?.id === record.id && m?.user_id === user?.id
      );
      selectDepartment(membership || buildOptimisticMembership(record, eventoId, user!.id));
      if (forcePicker) navigate("/");
      return;
    }

    // Ocupado por outra pessoa: o card já vem inerte, isto é só um guard.
    if (record.coordenador_id) {
      showToast("Este departamento já possui um coordenador." + (record.ownerName ? " " + record.ownerName : "") + ".");
      return;
    }

    // Disponível: abre a confirmação de assumir
    setConfirmModal({
      type: "claim",
      title: "Assumir Departamento",
      message: `Certeza que deseja coordenar o departamento ${record.name}?`,
      onConfirm: () => doClaim(record),
    });
  }

  async function doClaim(record: DepartmentRecord) {
    setConfirmModal(null);
    setClaiming(true);
    try {
      if (!user || !user.id) return;
      // O departamento já vem identificado pelo id (mesmo quando o slug não
      // está disponível na listagem).
      const dept: DepartmentRecord | null = record?.id
        ? { id: record.id, name: record.name, slug: record.slug || "" }
        : null;
      if (!dept) {
        showToast("Departamento não encontrado no banco de dados.");
        return;
      }

      const existingOwner = await getEventoDepartmentOwner(dept.id, eventoId || null);
      if (existingOwner) {
        if (existingOwner.userId === user.id) {
          const depts = await refreshSession();
          const membership = depts.find((m) => m?.department?.id === dept?.id && m?.user_id === user?.id);
          selectDepartment(membership || { id: dept.id, department: dept, role: "coordenador" });
        } else {
          showToast("Departamento já possui coordenador para este evento: " + existingOwner.name);
        }
        return;
      }

      // Garante o vínculo do departamento com o evento. Se o registro ainda
      // não existir (ou o retorno vier vazio), criamos e vinculamos.
      if (eventoId) {
        try {
          await linkDepartmentToEvento(eventoId, dept.id);
        } catch (linkErr) {
          console.warn("Departamento já vinculado ou falha ao vincular:", linkErr);
          showToast("Aviso: o departamento assumiu, mas o vínculo com o evento falhou.");
        }
      }

      // Registro do grid correspondente (pode ainda não existir se o dept acabou de ser criado)
      const target = deptRecords.find((d) => d.id === dept.id) || dept;

      // 1. Persiste a relação event-scoped (fonte de verdade do coordenador)
      if (eventoId) {
        await claimDepartmentForEvento(target.id, eventoId, user.id);
      } else {
        const { linkUserAsCoordinator } = await import("../services/departmentService");
        await linkUserAsCoordinator(target.id, user.id, null);
      }

      // 2. OPTIMISTIC UPDATE: Injeta na Navbar IMEDIATAMENTE
      const optimisticMembership = buildOptimisticMembership(target, eventoId, user.id);

      // Envia direto pro AuthContext
      selectDepartment(optimisticMembership);
      // Assumiu a partir da grade (/departamentos): vai direto para o Resumo.
      if (forcePicker) navigate("/");

      // 3. OPTIMISTIC UPDATE: Atualiza o Grid IMEDIATAMENTE
      setDeptRecords((prev) => prev.map((dept) =>
        (dept.id === target.id)
          ? { ...dept, coordenador_id: user.id, ownerId: user.id, ownerName: profile?.name || dept.ownerName || null }
          : dept
      ));

      // 4. Sincroniza em background silenciosamente
      refreshDeptRecords();
      refreshSession();
    } catch (err) {
      console.error("Erro no doClaim:", err);
      showToast(readErrMessage(err, "Erro ao reivindicar departamento."));
    } finally {
      setClaiming(false);
    }
  }

  async function handleCreateDepartment() {
    const name = capitalizeFirst(newDeptName.trim());
    if (!name || !user?.id) return;
    setCreatingDept(true);
    try {
      const department = await createDepartment(name, undefined, eventoId || null);
      if (eventoId) {
        try {
          await linkDepartmentToEvento(eventoId, department.id);
        } catch (linkErr) {
          console.error("Erro ao vincular departamento ao evento:", linkErr);
          showToast("Aviso: o departamento foi criado, mas o vínculo com o evento falhou.");
        }
        await claimDepartmentForEvento(department.id, eventoId, user.id);
      } else {
        const { linkUserAsCoordinator } = await import("../services/departmentService");
        await linkUserAsCoordinator(department.id, user.id, null);
      }
      const depts = await refreshSession();
      await refreshDeptRecords();
      const membership = depts.find(
        (m) => m?.department?.id === department.id && m?.user_id === user?.id
      );
      selectDepartment(
        membership || buildOptimisticMembership(department, eventoId, user.id)
      );
      closeNewDeptModal();
      setNewDeptName("");
      showToast("Departamento criado.");
    } catch (err) {
      console.error("Erro ao criar departamento:", err);
      showToast(readErrMessage(err, "Erro ao criar departamento."));
    } finally {
      setCreatingDept(false);
    }
  }

  const shareBase = window.location.origin;
  const signupLink = departmentSlug ? `${shareBase}/${departmentSlug}/cadastro` : "";
  const scaleLink = departmentSlug ? `${shareBase}/${departmentSlug}/escala` : "";
  const eventLabel = activeEvent ? formatEventoNome(activeEvent) : "";
  const eventDate = activeEvent ? formatEventoDate(activeEvent) : "";

  if (!departmentId || forcePicker) {
    return (
      <div className="space-y-6">
        {toast && (
          <div role="alert" className="app-toast fixed left-1/2 top-6 -translate-x-1/2 rounded-full bg-navy-800 px-5 py-3 text-sm font-semibold text-white shadow-xl">{toast}</div>
        )}

        {eventLabel && (
          <p className="ef-meta flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-semibold text-[var(--ef-text-2)]">{eventLabel}</span>
            {eventDate && (
              <span className="inline-flex items-center gap-1">
                <i className="fi fi-rr-calendar text-[10px]" aria-hidden="true" />
                {eventDate}
              </span>
            )}
          </p>
        )}

        {loading ? (
          <div className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        ) : (
          <div className="space-y-8">
            <DepartmentSection
              title="Meus departamentos"
              description="Departamentos que você coordena neste evento."
              departments={grouped.mine}
              variant="mine"
              disabled={claiming}
              onSelect={(dept) => handleCardClick(dept)}
            />

            <DepartmentSection
              title="Departamentos Disponíveis"
              departments={grouped.available}
              variant="available"
              disabled={claiming}
              onSelect={(dept) => handleCardClick(dept)}
            />

            <DepartmentSection
              title="Ocupados"
              description="Estes departamentos já têm coordenador neste evento."
              departments={grouped.takenByOthers}
              variant="taken"
              disabled={claiming}
              onSelect={() => {}}
            />

            <section className="space-y-3">
              <h3 className="ef-eyebrow">Criar</h3>
              <div className="grid gap-3 md:grid-cols-3">
                <button
                  type="button"
                  onClick={() => { setShowNewDeptModal(true); setNewDeptName(""); }}
                  className="group flex flex-col items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-[var(--ef-border)] bg-transparent p-6 text-left transition hover:border-[var(--ef-accent)] hover:bg-[var(--ef-accent-soft)]"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--ef-hover)] transition group-hover:bg-[var(--ef-accent-soft)]">
                    <i className="fi fi-rr-plus text-xl text-[var(--ef-faint)] transition group-hover:text-[var(--ef-accent-strong)]" />
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[var(--ef-text-2)] transition group-hover:text-[var(--ef-text)]">Novo Departamento</p>
                  <p className="text-xs text-[var(--ef-muted)]">Criar departamento personalizado</p>
                </button>
              </div>
            </section>
          </div>
        )}
        {confirmModal && (
          <ConfirmModal
            title={confirmModal.title}
            message={confirmModal.message}
            confirmLabel={confirmModal.type === "select" ? "Sim" : "Assumir"}
            cancelLabel={confirmModal.type === "select" ? "Não" : "Cancelar"}
            danger={false}
            onConfirm={confirmModal.onConfirm}
            onCancel={() => setConfirmModal(null)}
          />
        )}

        {showNewDeptModal && (
          <div className={`ef-backdrop fixed inset-0 z-[60] flex items-center justify-center p-4${closing ? " is-closing" : ""}`}>
            <div role="dialog" aria-modal="true" aria-labelledby="new-dept-title" className={`ef-modal-panel w-full max-w-sm p-6${closing ? " is-closing" : ""}`}>
              <h3 id="new-dept-title" className="ef-h2">Novo Departamento</h3>
              <label htmlFor="new-dept-name" className="mt-2 block text-sm leading-relaxed text-[var(--ef-muted)]">
                Digite o nome do departamento que deseja criar:
              </label>
              <input
                id="new-dept-name"
                type="text"
                value={newDeptName}
                onChange={(e) => setNewDeptName(capitalizeFirst(e.target.value))}
                placeholder="Ex: Limpeza, Estacionamento..."
                className="ef-input mt-3"
                autoFocus
                onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter" && newDeptName.trim()) handleCreateDepartment(); }}
              />
              <div className="mt-6 flex gap-3">
                <button type="button" onClick={closeNewDeptModal} disabled={creatingDept} className="ef-btn ef-btn-outline flex-1 disabled:opacity-50">
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleCreateDepartment}
                  disabled={!newDeptName.trim() || creatingDept}
                  className="ef-btn ef-btn-primary flex-1 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {creatingDept ? "Criando..." : "Criar e Assumir"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div role="alert" className="app-toast fixed left-1/2 top-6 -translate-x-1/2 rounded-full bg-navy-800 px-5 py-3 text-sm font-semibold text-white shadow-xl">{toast}</div>
      )}

      {/* KPI grid — card-elevated, label-sm + valor display-lg-mobile */}
      <section className="grid grid-cols-2 gap-3" aria-label="Indicadores do departamento">
        {loading ? (
          <>
            <SkeletonStat />
            <SkeletonStat />
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => navigate("/voluntarios")}
              aria-label="Ver voluntários do departamento"
              className="ef-card ef-card-hover flex flex-col gap-2 p-4 text-left"
            >
              <span className="flex items-center justify-between gap-2">
                <span className="ef-eyebrow">Voluntários</span>
                <i className="fi fi-rr-users text-[18px] text-[var(--ef-accent-strong)]" aria-hidden="true" />
              </span>
              <span className="flex flex-wrap items-baseline gap-1">
                <span className="text-[28px] font-bold leading-[34px] tracking-[-0.4px] text-[var(--ef-text)] tabular-nums">
                  {deptStats?.volunteers ?? "—"}
                </span>
                <span className="text-xs leading-4 text-[var(--ef-muted)]">ativos</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/programacao")}
              aria-label="Ver turnos da escala"
              className="ef-card ef-card-hover flex flex-col gap-2 p-4 text-left"
            >
              <span className="flex items-center justify-between gap-2">
                <span className="ef-eyebrow">Turnos</span>
                <i className="fi fi-rr-calendar-check text-[18px] text-success" aria-hidden="true" />
              </span>
              <span className="flex flex-wrap items-baseline gap-1">
                {coverage && coverage.shiftsTotal > 0 ? (
                  <>
                    <span className="text-[28px] font-bold leading-[34px] tracking-[-0.4px] text-[var(--ef-text)] tabular-nums">
                      {coverage.shiftsFilled}/{coverage.shiftsTotal}
                    </span>
                    <span className="text-xs leading-4 text-success">preenchidos</span>
                  </>
                ) : (
                  <>
                    <span className="text-[28px] font-bold leading-[34px] tracking-[-0.4px] text-[var(--ef-text)] tabular-nums">
                      {deptStats?.shifts ?? "—"}
                    </span>
                    <span className="text-xs leading-4 text-[var(--ef-muted)]">na escala</span>
                  </>
                )}
              </span>
            </button>
          </>
        )}
      </section>

      {/* Cobertura da escala — barra de progresso + lista acionável */}
      {coverage && (
        <section className="ef-card space-y-3 p-4" aria-labelledby="coverage-title">
          <div className="flex items-center justify-between gap-2">
            <h2 id="coverage-title" className="ef-h3">Cobertura da escala</h2>
            <span
              className={`ef-badge ${coverage.open > 0 ? "ef-badge-warn" : coverage.total > 0 ? "ef-badge-ok" : "ef-badge-neutral"}`}
            >
              {coverage.open > 0 ? (
                `${coverage.open} pendente${coverage.open === 1 ? "" : "s"}`
              ) : coverage.total > 0 ? (
                <>
                  <i className="fi fi-rr-check-circle" aria-hidden="true" />
                  {Math.round((coverage.filled / coverage.total) * 100)}% completo
                </>
              ) : (
                "Sem vagas definidas"
              )}
            </span>
          </div>

          {coverage.total > 0 && (
            <div
              role="progressbar"
              aria-label="Cobertura das vagas"
              aria-valuenow={Math.round((coverage.filled / coverage.total) * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 w-full overflow-hidden rounded-full bg-[var(--ef-tile-highest)]"
            >
              <div
                className="h-full rounded-full transition-[width] duration-state-change ease-out"
                style={{
                  width: `${Math.min(100, Math.round((coverage.filled / coverage.total) * 100))}%`,
                  background: coverage.open > 0 ? "var(--ef-warn-ink)" : "#10b981",
                }}
              />
            </div>
          )}

          {coverage.openShifts.length === 0 ? (
            <p className="ef-meta">
              {coverage.total === 0
                ? "Nenhum turno com vagas definidas ainda."
                : coverage.days.length === 1
                  ? `Todos os turnos de ${coverage.days[0].toLowerCase()} estão com as vagas preenchidas.`
                  : "Todos os turnos estão com as vagas preenchidas."}
            </p>
          ) : (
            <div className="divide-y divide-[var(--ef-border)]">
              {coverage.openShifts.map((shift) => (
                <div key={shift.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--ef-text)]">
                      {shift.day} · {shift.period}
                    </p>
                    <p className="text-xs text-[var(--ef-muted)]">
                      {shift.start} até {shift.end}
                      {shift.description ? ` · ${shift.description}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="ef-badge ef-badge-warn">
                      {shift.open} vaga{shift.open === 1 ? "" : "s"}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate("/programacao")}
                      aria-label={`Alocar voluntários em ${shift.day}, ${shift.period}`}
                      className="ef-btn ef-btn-sm ef-btn-primary"
                    >
                      <i className="fi fi-rr-plus text-xs" aria-hidden="true" />
                      Alocar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Compartilhamento rápido — card-action com tile, título e ações */}
      <section className="space-y-3" aria-labelledby="share-title">
        <h2 id="share-title" className="text-sm font-semibold uppercase leading-5 tracking-wider text-[var(--ef-muted)]">
          Compartilhamento rápido
        </h2>

        <div className="grid gap-3 md:grid-cols-2">
          <article className="ef-card ef-card-action p-4">
            <div className="flex items-start gap-3">
              <div className="ef-icon-tile">
                <i className="fi fi-rr-user-add text-lg" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="ef-h3">Convite para voluntários</h3>
                <p className="ef-meta mt-1">Envie o link para que os voluntários se cadastrem e informem sua disponibilidade.</p>
              </div>
            </div>
            <ShareActions
              url={signupLink}
              message={`Link de cadastro de voluntários, ${departmentName}:`}
              copyLabel="Copiar link"
              shareLabel="link de cadastro"
              variant="grid"
            />
          </article>

          <article className="ef-card ef-card-action p-4">
            <div className="flex items-start gap-3">
              <div className="ef-icon-tile !bg-[var(--ef-tile-high)] !text-[var(--ef-accent-strong)]">
                <i className="fi fi-rr-calendar text-lg" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h3 className="ef-h3">Escala</h3>
                <p className="ef-meta mt-1">Compartilhe o link para que todos consultem os turnos e horários no dia do evento.</p>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <CopyButton
                value={scaleLink}
                label="Compartilhar escala"
                copiedLabel="Link da escala copiado!"
                ariaLabel="Copiar link da escala"
                className="ef-btn ef-btn-44 bg-[var(--ef-secondary-container)] text-[var(--ef-on-secondary-container)]"
                iconClass="fi fi-rr-share"
              />
              <a
                href={scaleLink}
                target="_blank"
                rel="noopener noreferrer"
                className="ef-btn ef-btn-44 ef-btn-secondary"
              >
                <i className="fi fi-rr-arrow-up-right-from-square" aria-hidden="true" />
                Visualizar escala
              </a>
            </div>
          </article>
        </div>
      </section>

      {confirmModal && (
        <ConfirmModal
          title={confirmModal.title}
          message={confirmModal.message}
          confirmLabel={confirmModal.type === "select" ? "Sim" : "Assumir"}
          cancelLabel={confirmModal.type === "select" ? "Não" : "Cancelar"}
          danger={false}
          onConfirm={confirmModal.onConfirm}
          onCancel={() => setConfirmModal(null)}
        />
      )}
    </div>
  );
}
