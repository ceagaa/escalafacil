import { useState, useEffect, useMemo, useCallback, lazy, Suspense, Component, type ReactNode, type FormEvent } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link, useNavigate, useLocation } from "react-router-dom";
import {
  initialSchedule,
  initialVolunteers,
  emptyVolunteer,
  sanitizeLoadedSchedule,
  mapAppVolunteerToDb,
  makeId,
  buildOfflineSnapshot,
  saveOfflineSnapshot,
  loadOfflineSnapshot,
  navigationItems,
} from "./utils/helpers";
import { capitalizeFirst } from "./utils/text";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { useModalDismiss } from "./hooks/useModalDismiss";
import { useAuth } from "./context/AuthContext";
import { useEvent } from "./context/EventContext";
import {
  createVolunteer,
  updateVolunteer,
  deleteVolunteer,
} from "./services/volunteersService";
import {
  fetchDepartmentData,
  createShift,
  updateShift,
  deleteShift,
  saveShiftAssignments,
} from "./services/scheduleService";
import ShiftEditorModal from "./components/ShiftEditorModal";
import UserMenu from "./components/UserMenu";
import RequireAuth from "./components/RequireAuth";
import type {
  AllocateModalState,
  EventoTipo,
  ScheduleBlock,
  Shift,
  ShiftAssignment,
  ShiftEditorPayload,
  ShiftEditorState,
  Volunteer,
  VolunteerForm,
} from "./types";

const Login = lazy(() => import("./pages/Login"));
const EventSelector = lazy(() => import("./pages/EventSelector"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Programacao = lazy(() => import("./pages/Programacao"));
const Voluntarios = lazy(() => import("./pages/Voluntarios"));
const MeusDepartamentos = lazy(() => import("./pages/MeusDepartamentos"));
const ContaPerfil = lazy(() => import("./pages/conta/Perfil"));
const ContaSobre = lazy(() => import("./pages/conta/Sobre"));
const ContaEquipe = lazy(() => import("./pages/conta/Equipe"));
const ContaRevogarAcesso = lazy(() => import("./pages/conta/RevogarAcesso"));
const PublicCadastro = lazy(() => import("./pages/PublicCadastro"));
const PublicEscala = lazy(() => import("./pages/PublicEscala"));
const PoliticaPrivacidade = lazy(() => import("./pages/PoliticaPrivacidade"));
const AllocateVolunteersModal = lazy(() => import("./components/AllocateVolunteersModal"));
import BrandLogo from "./components/BrandLogo";
import ActiveContextBar from "./components/ActiveContextBar";

interface ErrorBoundaryProps {
  children?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--ef-bg)]">
          <div className="text-center">
            <p className="text-sm text-[var(--ef-muted)]">Erro ao carregar. Recarregue a página.</p>
            <button
              onClick={() => window.location.reload()}
              className="ef-btn ef-btn-primary mt-4"
            >
              Recarregar
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const CONGRESSO_DAYS = ["Sexta-feira", "Sábado", "Domingo"];

/** Retorna o rótulo do primeiro dia da escala para o tipo de evento. */
function getDefaultDay(eventType?: EventoTipo | null): string {
  if (eventType === "congresso_regional") return CONGRESSO_DAYS[0];
  return "Dia do Evento";
}

/** Localiza um turno no estado local da escala. */
function findShift(schedule: ScheduleBlock[], blockId: string, shiftId: string): Shift | null {
  return schedule.find((block) => block.id === blockId)
    ?.shifts.find((shift) => shift.id === shiftId) || null;
}

/** Converte os nomes avulsos do turno em linhas de shift_volunteers. */
function buildManualAssignments(shift: Shift | null | undefined): ShiftAssignment[] {
  return (shift?.manualNames || []).map((name) => ({ volunteer_id: null, manual_name: name }));
}

function readErrMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object" && "message" in error && typeof (error as { message?: unknown }).message === "string") {
    return (error as { message: string }).message;
  }
  return fallback;
}

const ROUTE_TITLES: Record<string, string> = {
  "/": "Resumo",
  "/programacao": "Escala",
  "/voluntarios": "Voluntários",
  "/meus-departamentos": "Meus departamentos",
  "/departamentos": "Departamentos",
  "/conta/perfil": "Meu perfil",
  "/conta/sobre": "Sobre o aplicativo",
  "/conta/equipe": "Equipe e permissões",
  "/conta/revogar": "Revogar acesso",
};

/** Detalhe de subpágina: botão de voltar + subtítulo no header do shell. */
const ROUTE_DETAIL: Record<string, { back: string; backLabel: string; subtitle: string }> = {
  "/conta/perfil": { back: "/", backLabel: "Resumo", subtitle: "Dados da sua conta" },
  "/conta/sobre": { back: "/", backLabel: "Resumo", subtitle: "Versão e apoio ao projeto" },
  "/conta/equipe": { back: "/", backLabel: "Resumo", subtitle: "Assistentes do departamento" },
  "/conta/revogar": { back: "/", backLabel: "Resumo", subtitle: "Deixar a coordenação" },
};

/** Rotas da conta — compartilhadas entre o shell com evento e a tela de eventos. */
const contaRoutes = (
  <>
    <Route path="/conta/perfil" element={<ContaPerfil />} />
    <Route path="/conta/sobre" element={<ContaSobre />} />
    <Route path="/conta/equipe" element={<ContaEquipe />} />
    <Route path="/conta/revogar" element={<ContaRevogarAcesso />} />
  </>
);

const NAV_GROUPS: { id: "painel" | "gestao"; label: string }[] = [
  { id: "painel", label: "Painel" },
  { id: "gestao", label: "Gestão" },
];

function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, activeDepartment, selectDepartment } = useAuth();
  const { activeEvent, eventoId, eventLoading, clearEvent } = useEvent();

  const [activeDay, setActiveDay] = useState(() => getDefaultDay(activeEvent?.tipo));
  const [schedule, setSchedule] = useLocalStorage<ScheduleBlock[]>("ap_schedule_v4_validation", initialSchedule, sanitizeLoadedSchedule);
  const [volunteers, setVolunteers] = useLocalStorage<Volunteer[]>("ap_volunteers", initialVolunteers);
  const [shiftEditor, setShiftEditor] = useState<ShiftEditorState | null>(null);
  const [volunteerForm, setVolunteerForm] = useState<VolunteerForm>(emptyVolunteer());
  const [toast, setToast] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [isOnline, setIsOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  const [hasLoadedRemoteData, setHasLoadedRemoteData] = useState(false);
  const [showMobileMore, setShowMobileMore] = useState(false);
  const [allocateModal, setAllocateModal] = useState<AllocateModalState | null>(null);

  // Saída padrão do bottom sheet "Mais opções": anima (120ms) antes de fechar.
  const sheetDismiss = useModalDismiss();
  const { dismiss: dismissSheet, closing: sheetClosing } = sheetDismiss;
  const closeMobileMore = useCallback(() => {
    void dismissSheet(() => setShowMobileMore(false));
  }, [dismissSheet]);

  const departmentId = activeDepartment?.department?.id || activeDepartment?.id || null;
  const departmentName = activeDepartment?.department?.name || "";
  const departmentSlug = activeDepartment?.department?.slug || "";
  const isCoordinator = activeDepartment?.role === "coordenador";
  const hasDepartment = Boolean(departmentId);

  const visibleNavigationItems = useMemo(
    () => navigationItems.filter((item) => {
      if (item.requiresDepartment && !hasDepartment) return false;
      if (item.coordinatorOnly && !isCoordinator) return false;
      return true;
    }),
    [isCoordinator, hasDepartment]
  );

  // Mantém o dia ativo coerente com o evento selecionado (assembleia tem um dia só).
  useEffect(() => {
    setActiveDay(getDefaultDay(activeEvent?.tipo));
  }, [eventoId, activeEvent?.tipo]);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    function handleOnline() { setIsOnline(true); }
    function handleOffline() { setIsOnline(false); }
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    setHasLoadedRemoteData(false);
  }, [departmentId, eventoId]);

  useEffect(() => {
    async function loadRemoteData() {
      if (!isOnline || hasLoadedRemoteData || !departmentId || !eventoId) return;
      try {
        const data = await fetchDepartmentData(departmentId, initialVolunteers, activeEvent?.tipo);
        setSchedule(data.schedule);
        setVolunteers(data.volunteers);
        setHasLoadedRemoteData(true);
      } catch (error) {
        console.warn("Falha ao buscar dados.", error);
        showToast("Falha ao sincronizar: " + (readErrMessage(error, "verifique a conexão com o servidor")));
        const backup = await loadOfflineSnapshot();
        if (backup) {
          setSchedule(backup.schedule || initialSchedule);
          setVolunteers(backup.volunteers || initialVolunteers);
        }
      }
    }
    loadRemoteData();
  }, [isOnline, hasLoadedRemoteData, departmentId, eventoId, activeEvent?.tipo, setSchedule, setVolunteers]);

  useEffect(() => {
    const snapshot = buildOfflineSnapshot(schedule, volunteers);
    saveOfflineSnapshot(snapshot);
  }, [schedule, volunteers]);

  const dayCards = useMemo(() => schedule.filter((item) => item.day === activeDay), [schedule, activeDay]);

  // Dias que a tela realmente exibe para o tipo do evento. Blocos de outro tipo
  // (ex.: resquício de "Dia do Evento" num congresso) não entram no editor de
  // turnos — senão o turno seria salvo num bloco invisível.
  const eventDays = useMemo(
    () => (activeEvent?.tipo === "congresso_regional" ? CONGRESSO_DAYS : ["Dia do Evento"]),
    [activeEvent?.tipo]
  );
  const scheduleForEditor = useMemo(
    () => schedule.filter((block) => eventDays.includes(block.day)),
    [schedule, eventDays]
  );

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 2200);
  }

  /** Persiste as designações de um turno preservando os nomes avulsos. */
  function persistAssignments(shiftId: string, volunteerIds: string[], manualAssignments: ShiftAssignment[], actionLabel: string) {
    if (!departmentId || String(shiftId).startsWith("local-")) return;
    const assignments = [
      ...volunteerIds.map((id) => ({ volunteer_id: id, manual_name: null })),
      ...manualAssignments,
    ];
    saveShiftAssignments(shiftId, assignments, departmentId).catch((err) => {
      console.warn("Falha ao salvar " + actionLabel + ".", err);
      showToast("Não foi possível salvar a " + actionLabel + " no servidor.");
    });
  }

  function handleEditShift(payload: ShiftEditorState) { setShiftEditor(payload); }
  function handleCreateShift(blockId?: string) {
    // Sem bloco explícito, usa o período do dia que está aberto (Manhã primeiro).
    // Antes caía no primeiro bloco da escala e o turno "sumia" em outro dia.
    const fallbackBlock =
      schedule.find((block) => block.day === activeDay && block.period === "Manhã") ??
      schedule.find((block) => block.day === activeDay);
    setShiftEditor({ blockId: blockId || fallbackBlock?.id, shiftId: null });
  }

  async function handleDeleteShift(blockId: string, shiftId: string) {
    if (!departmentId) return;
    setSchedule((current) =>
      current.map((block) =>
        block.id === blockId
          ? { ...block, shifts: block.shifts.filter((s) => s.id !== shiftId) }
          : block
      )
    );
    if (String(shiftId).startsWith("local-")) {
      showToast("Turno excluído.");
      return;
    }
    if (!isOnline) {
      showToast("Turno excluído offline. Sincronize quando voltar a internet.");
      return;
    }
    try {
      await deleteShift(departmentId, shiftId);
      showToast("Turno excluído.");
    } catch (error) {
      console.warn("Falha ao excluir turno no servidor.", error);
      showToast("Não foi possível excluir o turno. Recarregue a página.");
      setHasLoadedRemoteData(false);
    }
  }

  function handleOpenAllocate(payload: AllocateModalState) {
    setAllocateModal(payload);
  }

  function handleAllocateVolunteer(volunteerId: string) {
    if (!allocateModal) return;
    const { blockId, shiftId } = allocateModal;
    const currentShift = findShift(schedule, blockId, shiftId);
    const currentIds = currentShift?.volunteerIds || [];
    if (currentIds.includes(volunteerId)) return;
    const newIds = [...currentIds, volunteerId];
    const manualAssignments = buildManualAssignments(currentShift);
    setSchedule((current) =>
      current.map((block) =>
        block.id === blockId
          ? { ...block, shifts: block.shifts.map((s) => s.id === shiftId ? { ...s, volunteerIds: newIds } : s) }
          : block
      )
    );
    setAllocateModal((prev) => prev ? { ...prev, shift: { ...prev.shift, volunteerIds: newIds } } : null);
    persistAssignments(shiftId, newIds, manualAssignments, "alocação");
  }

  function handleDeallocateVolunteer(volunteerId: string) {
    if (!allocateModal) return;
    const { blockId, shiftId } = allocateModal;
    const currentShift = findShift(schedule, blockId, shiftId);
    const currentIds = currentShift?.volunteerIds || [];
    const newIds = currentIds.filter((id) => id !== volunteerId);
    const manualAssignments = buildManualAssignments(currentShift);
    setSchedule((current) =>
      current.map((block) =>
        block.id === blockId
          ? { ...block, shifts: block.shifts.map((s) => s.id === shiftId ? { ...s, volunteerIds: newIds } : s) }
          : block
      )
    );
    setAllocateModal((prev) => prev ? { ...prev, shift: { ...prev.shift, volunteerIds: newIds } } : null);
    persistAssignments(shiftId, newIds, manualAssignments, "desalocação");
  }

  async function saveShiftFromModal(data: ShiftEditorPayload) {
    if (!departmentId) return;

    // Sem o bloco correspondente ao dia, o turno seria salvo num bloco que não
    // aparece na tela. Melhor avisar do que "sumir" com o turno.
    if (!schedule.some((block) => block.id === data.blockId)) {
      showToast("Período do dia não encontrado. Recarregue a página.");
      return;
    }

    const manualNames = data.manualName ? [data.manualName] : [];
    let localShiftId: string | null = null;

    if (data.shiftId) {
      setSchedule((current) =>
        current.map((block) => ({
          ...block,
          shifts: block.shifts.map((shift) =>
            shift.id === data.shiftId
              ? { ...shift, start: data.startTime, end: data.endTime, description: data.description, vagas: data.vagas, responsible: data.responsible, volunteerIds: data.selectedIds, manualNames }
              : shift
          ),
        }))
      );
    } else {
      localShiftId = makeId("local-shift");
      setSchedule((current) =>
        current.map((block) =>
          block.id === data.blockId
            ? { ...block, shifts: [...block.shifts, { id: localShiftId!, start: data.startTime, end: data.endTime, description: data.description, vagas: data.vagas, responsible: data.responsible, volunteerIds: data.selectedIds, manualNames }] }
            : block
        )
      );
    }

    setShiftEditor(null);

    if (!isOnline) {
      showToast("Salvo offline. Sincronize quando voltar a internet.");
      return;
    }

    showToast(data.shiftId ? "Salvando turno..." : "Criando turno...");

    try {
      let targetShiftId: string | null = data.shiftId;
      if (targetShiftId) {
        await updateShift(departmentId, targetShiftId, { start_time: data.startTime, end_time: data.endTime, description: data.description, vagas: data.vagas, responsible: data.responsible });
      } else {
        const created = await createShift(departmentId, data.blockId, { start_time: data.startTime, end_time: data.endTime, description: data.description, vagas: data.vagas, responsible: data.responsible });
        targetShiftId = created.id;
        const createdShiftId = created.id;
        const replacedLocalId = localShiftId;
        setSchedule((current) =>
          current.map((block) =>
            block.id === data.blockId
              ? { ...block, shifts: block.shifts.map((shift) => shift.id === replacedLocalId ? { ...shift, id: createdShiftId } : shift) }
              : block
          )
        );
      }
      const assignments: ShiftAssignment[] = [
        ...data.selectedIds.map((id) => ({ volunteer_id: id, manual_name: null })),
        ...(data.manualName ? [{ volunteer_id: null, manual_name: data.manualName }] : []),
      ];
      await saveShiftAssignments(targetShiftId, assignments, departmentId);
      showToast(data.shiftId ? "Turno atualizado." : "Turno criado.");
    } catch (error) {
      console.warn("Falha ao salvar escala no servidor.", error);
      showToast("Não foi possível salvar no servidor. Recarregue a página.");
      setHasLoadedRemoteData(false);
    }
  }

  async function saveVolunteer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = capitalizeFirst(volunteerForm.name.trim());
    if (!name || !departmentId) return;
    const payload: VolunteerForm = { ...volunteerForm, name, congregation: capitalizeFirst(volunteerForm.congregation.trim()), phone: volunteerForm.phone.trim() };
    const payloadId = payload.id;

    if (!isOnline) {
      if (payloadId) {
        setVolunteers((current) => current.map((v) => (v.id === payloadId ? { ...v, ...payload, id: payloadId, active: v.active !== false } : v)));
        showToast("Voluntário atualizado offline.");
      } else {
        setVolunteers((current) => [{ ...payload, id: makeId("local-v"), active: true }, ...current]);
        showToast("Voluntário cadastrado offline.");
      }
      setVolunteerForm(emptyVolunteer());
      return;
    }

    try {
      const dbData = mapAppVolunteerToDb(payload);
      if (payloadId && !String(payloadId).startsWith("local-")) {
        const updated = await updateVolunteer(payloadId, departmentId, dbData);
        setVolunteers((current) => current.map((v) => (v.id === payloadId ? updated : v)));
        showToast("Voluntário atualizado.");
      } else {
        const created = await createVolunteer(departmentId, dbData);
        setVolunteers((current) => [created, ...current]);
        showToast("Voluntário cadastrado.");
      }
      setVolunteerForm(emptyVolunteer());
    } catch (error) {
      console.warn("Falha ao salvar voluntário no servidor.", error);
      showToast("Não foi possível salvar no servidor.");
    }
  }

  async function removeVolunteer(id: string) {
    setVolunteers((current) => current.filter((v) => v.id !== id));
    setSchedule((current) =>
      current.map((block) => ({
        ...block,
        shifts: block.shifts.map((shift) => ({
          ...shift,
          volunteerIds: shift.volunteerIds.filter((vid) => vid !== id),
        })),
      }))
    );
    if (!isOnline || String(id).startsWith("local-") || !departmentId) {
      showToast("Voluntário removido da lista e da escala.");
      return;
    }
    try {
      await deleteVolunteer(id, departmentId);
      showToast("Voluntário removido da lista e da escala.");
    } catch (error) {
      console.warn("Falha ao excluir voluntário no servidor.", error);
      showToast("Não foi possível excluir no servidor. Recarregue a página.");
      setHasLoadedRemoteData(false);
    }
  }

  async function approveVolunteer(id: string) {
    if (!departmentId) return;
    if (!isOnline) {
      setVolunteers((current) => current.map((v) => (v.id === id ? { ...v, active: true } : v)));
      showToast("Voluntário aprovado offline.");
      return;
    }
    try {
      await updateVolunteer(id, departmentId, { active: true });
      setVolunteers((current) => current.map((v) => (v.id === id ? { ...v, active: true } : v)));
      showToast("Voluntário aprovado.");
    } catch (error) {
      console.warn("Falha ao aprovar voluntário.", error);
      showToast("Não foi possível aprovar o voluntário.");
    }
  }

  async function rejectVolunteer(id: string) {
    setVolunteers((current) => current.filter((v) => v.id !== id));
    if (!isOnline || String(id).startsWith("local-") || !departmentId) {
      showToast("Cadastro recusado.");
      return;
    }
    try {
      await deleteVolunteer(id, departmentId);
      showToast("Cadastro recusado.");
    } catch (error) {
      console.warn("Falha ao recusar voluntário.", error);
      showToast("Não foi possível recusar no servidor. Recarregue a página.");
      setHasLoadedRemoteData(false);
    }
  }

  /** Volta para a tela de escolha de eventos (item "Trocar evento" da conta). */
  const switchEvent = useCallback(() => {
    clearEvent();
    selectDepartment(null);
  }, [clearEvent, selectDepartment]);

  function handleLogout() {
    selectDepartment(null);
    clearEvent();
    logout();
  }

  useEffect(() => {
    if (!eventoId && activeDepartment) {
      selectDepartment(null);
    }
  }, [eventoId, activeDepartment, selectDepartment]);

  // Sheet "Mais opções": fecha com Escape e trava o scroll do fundo.
  useEffect(() => {
    if (!showMobileMore) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeMobileMore();
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showMobileMore, closeMobileMore]);

  const activeView = location.pathname;
  const routeTitle = ROUTE_TITLES[activeView] || "";
  const routeDetail = ROUTE_DETAIL[activeView];
  /** Marca o item de navegação também quando a rota atual é filha de um item. */
  const isNavItemActive = (path: string) =>
    path === "/" ? activeView === "/" : activeView === path || activeView.startsWith(`${path}/`);

  function navTo(path: string) {
    navigate(path);
    closeMobileMore();
  }

  const mobilePrimaryItems = visibleNavigationItems.slice(0, 3);
  const hasActiveMoreItem = visibleNavigationItems.slice(3).some((item) => isNavItemActive(item.path));

  if (eventLoading) {
    return (
      <div className="ap-app min-h-screen">
        <div className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-[var(--ef-muted)]">Carregando evento...</p>
        </div>
      </div>
    );
  }

  if (!eventoId) {
    return (
      <div className="ap-app min-h-screen">
        <header className="ap-header">
          <div className="w-full px-5 py-4 md:px-8 md:py-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {routeDetail && (
                  <Link
                    to={routeDetail.back}
                    aria-label={`Voltar para ${routeDetail.backLabel}`}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--ef-border)] bg-[var(--ef-tile)] text-[var(--ef-text)] transition-colors hover:bg-[var(--ef-hover)]"
                  >
                    <i className="fi fi-rr-arrow-left text-lg" aria-hidden="true" />
                  </Link>
                )}
                {routeDetail ? (
                  <div className="min-w-0 flex-1">
                    <h1 className="ef-h2 truncate">{routeTitle}</h1>
                    <p className="truncate text-xs leading-4 text-[var(--ef-muted)]">{routeDetail.subtitle}</p>
                  </div>
                ) : (
                  <BrandLogo className="h-9 w-[149px]" />
                )}
              </div>
              <div className="flex items-center gap-2">
                {user && <UserMenu user={user} onLogout={handleLogout} />}
              </div>
            </div>
          </div>
        </header>
        <section className="ap-main-content space-y-6 p-4 pt-6 md:p-8">
          <Suspense fallback={<div className="flex items-center justify-center py-12"><p className="text-sm text-[var(--ef-muted)]">Carregando...</p></div>}>
            <Routes>
              {contaRoutes}
              <Route path="*" element={<EventSelector />} />
            </Routes>
          </Suspense>
        </section>
      </div>
    );
  }

  return (
    <div className="ap-app min-h-screen">
      <a href="#main" className="skip-link">Pular para o conteúdo</a>

      {toast && (
        <div role="alert" className="app-toast fixed left-1/2 -translate-x-1/2 rounded-full bg-navy-800 px-5 py-3 text-sm font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}

      <aside className="fixed left-0 top-0 hidden h-full w-72 border-r border-[var(--ef-border)] bg-[var(--ef-sidebar)] p-5 lg:block" aria-label="Menu principal">
        <div>
          <BrandLogo className="ap-brand-logo mb-6 h-14 w-[134px]" />
        </div>

        {NAV_GROUPS.map((group) => {
          const groupItems = visibleNavigationItems.filter(
            (item) => (item.group || "painel") === group.id
          );
          if (groupItems.length === 0) return null;
          return (
            <div key={group.id} className="mt-6 first:mt-2">
              <div className="mb-2 flex items-center gap-3 px-2">
                <span className="ef-eyebrow">{group.label}</span>
                <span className="h-px flex-1 border-t border-[var(--ef-border)]" />
              </div>
              <nav className="space-y-1.5" aria-label={`Navegação ${group.label}`}>
                {groupItems.map((item) => (
                  <button key={item.path} onClick={() => navTo(item.path)} aria-current={isNavItemActive(item.path) ? "page" : undefined} className={`app-nav-button flex w-full items-center gap-3 transition ${isNavItemActive(item.path) ? "is-active" : ""}`}>
                    <i className={item.iconClass} aria-hidden="true" />
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>
          );
        })}

        <div className="absolute bottom-5 left-5 right-5">
          {user && (
            <UserMenu
              user={user}
              onLogout={handleLogout}
              placement="sidebar"
              onSwitchEvent={switchEvent}
            />
          )}
        </div>
      </aside>

      <main id="main" tabIndex={-1} className="lg:pl-72">
        <header className="ap-header">
          <div className="w-full px-4 py-3 md:px-8 md:py-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {routeDetail && (
                  <Link
                    to={routeDetail.back}
                    aria-label={`Voltar para ${routeDetail.backLabel}`}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--ef-border)] bg-[var(--ef-tile)] text-[var(--ef-text)] transition-colors hover:bg-[var(--ef-hover)]"
                  >
                    <i className="fi fi-rr-arrow-left text-lg" aria-hidden="true" />
                  </Link>
                )}
                <div className="min-w-0 flex-1">
                  <h1 className={`${routeDetail ? "ef-h2" : "ef-h1"} truncate`}>
                    {routeTitle || "EscalaFácil"}
                  </h1>
                  {routeDetail && (
                    <p className="truncate text-xs leading-4 text-[var(--ef-muted)]">{routeDetail.subtitle}</p>
                  )}
                </div>
              </div>
            </div>
            {/* Sem barra de contexto nas páginas da conta (/conta/*): o título
                já identifica a opção escolhida, sem carregar o nome do evento. */}
            {!routeDetail && <ActiveContextBar />}
          </div>
        </header>

        <section className="ap-main-content space-y-5 p-4 pt-6 md:p-8">
          <Suspense fallback={<div className="flex items-center justify-center py-12"><p className="text-sm text-[var(--ef-muted)]">Carregando...</p></div>}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/departamentos" element={<Dashboard forcePicker />} />
              <Route path="/meus-departamentos" element={<MeusDepartamentos />} />
              {hasDepartment && (
                <>
                  <Route path="/programacao" element={<Programacao activeDay={activeDay} setActiveDay={setActiveDay} dayCards={dayCards} volunteers={volunteers} now={now} onEditShift={handleEditShift} onCreateShift={handleCreateShift} onDeleteShift={handleDeleteShift} onAllocateVolunteers={handleOpenAllocate} departmentName={departmentName} departmentSlug={departmentSlug} eventType={activeEvent?.tipo} dataEvento={activeEvent?.data_evento} />} />
                  <Route path="/voluntarios" element={<Voluntarios volunteers={volunteers} volunteerForm={volunteerForm} setVolunteerForm={setVolunteerForm} onSave={saveVolunteer} onEdit={(v) => setVolunteerForm({ id: v.id, name: capitalizeFirst(v.name), congregation: capitalizeFirst(v.congregation || ""), phone: v.phone || "" })} onDelete={removeVolunteer} onApprove={approveVolunteer} onReject={rejectVolunteer} departmentName={departmentName} />} />
                </>
              )}
              {contaRoutes}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </section>
      </main>

      {showMobileMore && (
        <div id="mobile-more-menu" role="dialog" aria-modal="true" aria-label="Mais opções" className="ap-more-sheet">
          <button
            type="button"
            aria-label="Fechar mais opções"
            className={`ap-more-sheet-backdrop${sheetClosing ? " is-closing" : ""}`}
            onClick={closeMobileMore}
          />
          <div className={`ef-sheet ap-more-sheet-panel${sheetClosing ? " is-closing" : ""}`}>
            <button
              type="button"
              aria-label="Deslizar para fechar"
              onClick={closeMobileMore}
              className="flex w-full justify-center py-1"
            >
              <span className="ef-sheet-handle" aria-hidden="true" />
            </button>
            <div className="flex items-center justify-between gap-3 px-2 pb-1 pt-3">
              <p className="ef-h3">Mais opções</p>
              <button
                type="button"
                className="ef-btn ef-btn-sm ef-btn-ghost"
                onClick={closeMobileMore}
              >
                Fechar
              </button>
            </div>

            {NAV_GROUPS.map((group) => {
              const groupItems = visibleNavigationItems.filter(
                (item) => (item.group || "painel") === group.id && !mobilePrimaryItems.includes(item)
              );
              if (groupItems.length === 0) return null;
              return (
                <div key={group.id} className="mt-1">
                  <p className="ap-more-sheet-label">{group.label}</p>
                  {groupItems.map((item) => (
                    <button key={item.path} type="button" onClick={() => navTo(item.path)} aria-current={isNavItemActive(item.path) ? "page" : undefined} className="ap-mobile-more-item w-full">
                      <i className={item.iconClass} aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    </button>
                  ))}
                </div>
              );
            })}
            {/* "Sair" saiu daqui: agora fica apenas no menu do avatar. */}
          </div>
        </div>
      )}

      <nav className="ap-mobile-nav lg:hidden" aria-label="Navegação principal">
        {mobilePrimaryItems.map((item) => (
          <button key={item.path} onClick={() => navTo(item.path)} aria-current={isNavItemActive(item.path) ? "page" : undefined} className={`app-mobile-nav-button ${isNavItemActive(item.path) ? "is-active" : ""}`}>
            <i className={item.iconClass} />
            <span>{item.label}</span>
          </button>
        ))}
        <button type="button" onClick={() => setShowMobileMore((current) => !current)} aria-expanded={showMobileMore} aria-controls={showMobileMore ? "mobile-more-menu" : undefined} className={`app-mobile-nav-button ${hasActiveMoreItem || showMobileMore ? "is-active" : ""}`}>
          <i className="fi fi-rr-apps" />
          <span>Mais</span>
        </button>
        {user && (
          <div className="flex items-center justify-center">
            <UserMenu
              user={user}
              onLogout={handleLogout}
              placement="nav"
              onSwitchEvent={switchEvent}
            />
          </div>
        )}
      </nav>

      {shiftEditor && (
        <ShiftEditorModal shiftEditor={shiftEditor} volunteers={volunteers} schedule={scheduleForEditor} departmentId={departmentId} coordinatorName={isCoordinator ? user?.name || null : null} dataEvento={activeEvent?.data_evento} onClose={() => setShiftEditor(null)} onSave={saveShiftFromModal} />
      )}

      {allocateModal && (
        <AllocateVolunteersModal
          block={allocateModal.block}
          shift={allocateModal.shift}
          volunteers={volunteers.filter((v) => v.active !== false)}
          assignedVolunteerIds={allocateModal.shift?.volunteerIds || []}
          onAllocate={handleAllocateVolunteer}
          onDeallocate={handleDeallocateVolunteer}
          onClose={() => setAllocateModal(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><p className="text-sm text-[var(--ef-muted)]">Carregando...</p></div>}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/politica-de-privacidade" element={<PoliticaPrivacidade />} />
            <Route path="/:slug/cadastro" element={<PublicCadastro />} />
            <Route path="/:slug/escala" element={<PublicEscala />} />
            <Route path="*" element={<RequireAuth><AppLayout /></RequireAuth>} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
