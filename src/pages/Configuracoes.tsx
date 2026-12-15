import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  findProfileByEmail,
  addDepartmentMember,
  listDepartmentMembers,
  removeDepartmentMember,
  revokeDepartmentCoordinator,
} from "../services/departmentService";
import type { DepartmentMemberRow } from "../types";
import { Modal } from "../components/UI";
import ShareActions from "../components/ShareActions";
import { useTheme } from "../hooks/useTheme";
import { THEME_OPTIONS } from "./Aparencia";

const APP_VERSION = "1.3.0";

type SettingsPanel = "about" | "link" | "team" | "revoke" | null;

interface SettingsRowProps {
  iconClass: string;
  title: string;
  description: string;
  /** Valor resumido exibido à direita (ex.: tema atual, versão). */
  value?: string;
  onClick?: () => void;
  to?: string;
  /** Tom do tile de ícone: "accent" (teal), "neutral" ou "danger". */
  tone?: "accent" | "neutral" | "danger";
}

const ROW_CLASS =
  "flex w-full items-center justify-between gap-3 p-3 text-left transition-colors hover:bg-[var(--ef-hover)]";

const TONE_TILE: Record<string, string> = {
  accent: "bg-[var(--ef-tile)] text-[var(--ef-accent-strong)]",
  neutral: "bg-[var(--ef-tile)] text-[var(--ef-muted)]",
  danger: "bg-[var(--ef-danger-soft)] text-[var(--ef-danger-ink)]",
};

/** Linha de opção no formato de lista (ícone 36px, título, descrição, valor e chevron). */
function SettingsRow({ iconClass, title, description, value, onClick, to, tone = "accent" }: SettingsRowProps) {
  const danger = tone === "danger";
  const content = (
    <>
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-tile ${TONE_TILE[tone]}`}
          aria-hidden="true"
        >
          <i className={`${iconClass} text-xl`} />
        </span>
        <span className="flex min-w-0 flex-col">
          <span
            className={`text-sm font-semibold leading-5 ${
              danger ? "text-[var(--ef-danger-ink)]" : "text-[var(--ef-text)]"
            }`}
          >
            {title}
          </span>
          <span className="text-xs leading-4 text-[var(--ef-muted)]">{description}</span>
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-[var(--ef-muted)]">
        {value && <span className="text-xs tabular-nums">{value}</span>}
        <i
          className={`fi fi-rr-angle-right text-lg ${danger ? "text-[var(--ef-danger-ink)]" : ""}`}
          aria-hidden="true"
        />
      </span>
    </>
  );

  if (to) {
    return (
      <Link to={to} className={ROW_CLASS}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={ROW_CLASS}>
      {content}
    </button>
  );
}

/** Seção com título fora do cartão (eyebrow uppercase) e linhas divididas dentro. */
function SettingsGroup({ title, danger = false, children }: { title: string; danger?: boolean; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2
        className={`text-sm font-semibold uppercase tracking-wider ${
          danger ? "text-[var(--ef-danger-ink)]" : "text-[var(--ef-muted)]"
        }`}
      >
        {title}
      </h2>
      <div
        className={`overflow-hidden rounded-card border bg-[var(--ef-card)] ${
          danger ? "border-[var(--ef-danger-soft)]" : "border-[var(--ef-border)]"
        }`}
      >
        <div className="divide-y divide-[var(--ef-border)]">{children}</div>
      </div>
    </section>
  );
}

function AboutOptions() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-tile bg-[var(--ef-tile)] px-4 py-3 text-sm">
        <span className="text-[var(--ef-muted)]">Versão do aplicativo</span>
        <span className="font-semibold text-[var(--ef-text)]">{APP_VERSION}</span>
      </div>
      <p className="text-sm leading-relaxed text-[var(--ef-muted)]">
        O EscalaFácil organiza escalas, voluntários e departamentos de eventos sazonais em um só
        lugar.
      </p>
    </div>
  );
}

function readErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "message" in err && typeof (err as { message?: unknown }).message === "string") {
    return (err as { message: string }).message;
  }
  return fallback;
}

interface RevokeOptionsProps {
  departmentId: string;
  departmentName: string;
  userId: string;
  onRevoked: () => Promise<void> | void;
}

/** Revogação em duas etapas dentro do modal da Zona de risco. */
function RevokeOptions({ departmentId, departmentName, userId, onRevoked }: RevokeOptionsProps) {
  const [step, setStep] = useState(1);
  const [confirmName, setConfirmName] = useState("");
  const [revoking, setRevoking] = useState(false);
  const [error, setError] = useState("");

  const canConfirm = departmentName.trim().length > 0 && confirmName.trim() === departmentName;

  async function handleRevoke() {
    setRevoking(true);
    setError("");
    try {
      await revokeDepartmentCoordinator(departmentId, userId);
      await onRevoked();
    } catch (err) {
      setError(readErrorMessage(err, "Erro ao revogar coordenação."));
    } finally {
      setRevoking(false);
    }
  }

  if (step === 1) {
    return (
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-[var(--ef-text-2)]">
          Você deixará de coordenar{" "}
          <strong className="font-semibold text-[var(--ef-text)]">{departmentName}</strong> e perderá
          acesso ao painel deste departamento. Essa ação não pode ser desfeita.
        </p>
        {error && (
          <p role="alert" className="ef-alert ef-alert-danger">
            {error}
          </p>
        )}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => { setConfirmName(""); setStep(2); }}
            className="ef-btn ef-btn-danger flex-1"
          >
            Revogar acesso de coordenador
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h3 className="ef-h3">Confirmação final</h3>
      <label htmlFor="revoke-dept-name" className="block text-sm leading-relaxed text-[var(--ef-text-2)]">
        Para confirmar, digite o nome do departamento:
      </label>
      <input
        id="revoke-dept-name"
        type="text"
        value={confirmName}
        onChange={(event) => setConfirmName(event.target.value)}
        placeholder={departmentName}
        className="ef-input"
        autoFocus
      />
      <p className="text-xs text-[var(--ef-muted)]">
        Digite <strong className="font-semibold text-[var(--ef-text)]">{departmentName}</strong>{" "}
        exatamente como aparece.
      </p>
      {error && (
        <p role="alert" className="ef-alert ef-alert-danger">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={handleRevoke}
        disabled={!canConfirm || revoking}
        className="ef-btn ef-btn-danger w-full disabled:cursor-not-allowed disabled:opacity-40"
      >
        {revoking ? "Revogando..." : "Confirmar revogação"}
      </button>
      <button type="button" onClick={() => setStep(1)} className="ef-btn ef-btn-outline w-full">
        Voltar
      </button>
    </div>
  );
}

export default function Configuracoes() {
  const navigate = useNavigate();
  const { activeDepartment, user, selectDepartment, refreshSession } = useAuth();
  const { preference } = useTheme();
  const departmentId = activeDepartment?.department?.id || activeDepartment?.id || null;
  const departmentName = activeDepartment?.department?.name || "";
  const role = activeDepartment?.role;
  const isCoordinator = role === "coordenador";

  const [panel, setPanel] = useState<SettingsPanel>(null);
  const [members, setMembers] = useState<DepartmentMemberRow[]>([]);
  const [email, setEmail] = useState("");
  const [teamError, setTeamError] = useState("");
  const [teamNotice, setTeamNotice] = useState("");
  const [addingMember, setAddingMember] = useState(false);

  const departmentSlug = activeDepartment?.department?.slug || "";
  const publicScaleLink = departmentSlug
    ? window.location.origin + "/" + departmentSlug + "/escala"
    : "";

  const themeLabel = THEME_OPTIONS.find((option) => option.value === preference)?.label || "Automático";

  useEffect(() => {
    if (!departmentId || !isCoordinator) return;
    listDepartmentMembers(departmentId)
      .then(setMembers)
      .catch(() => setMembers([]));
  }, [departmentId, isCoordinator]);

  async function handleAddMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !departmentId) return;
    setAddingMember(true);
    setTeamError("");
    setTeamNotice("");
    try {
      const profile = await findProfileByEmail(trimmed);
      if (!profile) {
        setTeamError("Nenhum usuário encontrado com este e-mail.");
        return;
      }
      if (profile.id === user?.id) {
        setTeamError("Você já é membro deste departamento.");
        return;
      }
      await addDepartmentMember(departmentId, profile.id, "assistente");
      setEmail("");
      setTeamNotice("Assistente adicionado com sucesso!");
      const refreshed = await listDepartmentMembers(departmentId);
      setMembers(refreshed);
    } catch (err) {
      setTeamError(readErrorMessage(err, "Erro ao adicionar membro."));
    } finally {
      setAddingMember(false);
    }
  }

  async function handleRemoveMember(membershipId: string) {
    setTeamError("");
    setTeamNotice("");
    try {
      await removeDepartmentMember(membershipId);
      setMembers((current) => current.filter((member) => member.id !== membershipId));
      setTeamNotice("Membro removido.");
    } catch (err) {
      setTeamError(readErrorMessage(err, "Erro ao remover membro."));
    }
  }

  async function handleRevoked() {
    setPanel(null);
    selectDepartment(null);
    await refreshSession();
    navigate("/");
  }

  const closePanel = () => setPanel(null);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <SettingsGroup title="Preferências">
        <SettingsRow
          iconClass="fi fi-rr-palette"
          title="Aparência"
          description="Tema claro, escuro ou automático"
          value={themeLabel}
          to="/configuracoes/aparencia"
        />
        <SettingsRow
          iconClass="fi fi-rr-info"
          title="Sobre o aplicativo"
          description="Versão, suporte e apoio ao projeto"
          value={`v${APP_VERSION}`}
          tone="neutral"
          onClick={() => setPanel("about")}
        />
      </SettingsGroup>

      {isCoordinator && (
        <SettingsGroup title="Departamento">
          <SettingsRow
            iconClass="fi fi-rr-users"
            title="Equipe e permissões"
            description="Adicione assistentes pelo e-mail"
            onClick={() => setPanel("team")}
          />
          <SettingsRow
            iconClass="fi fi-rr-link"
            title="Link público da escala"
            description="Copie ou compartilhe com os voluntários"
            tone="neutral"
            onClick={() => setPanel("link")}
          />
        </SettingsGroup>
      )}

      <SettingsGroup title="Privacidade">
        <SettingsRow
          iconClass="fi fi-rr-shield-check"
          title="Política de Privacidade"
          description="Como seus dados são utilizados"
          tone="neutral"
          to="/politica-de-privacidade"
        />
      </SettingsGroup>

      {!isCoordinator && (
        <div className="ef-card p-6 text-center md:p-7">
          <div className="ef-empty-icon mx-auto !bg-[var(--ef-hover)] text-2xl">
            <i className="fi fi-rr-lock" />
          </div>
          <h2 className="ef-h2 mt-4">Acesso restrito a coordenadores</h2>
          <p className="mt-2 text-sm text-[var(--ef-muted)]">
            Somente o coordenador do departamento pode gerenciar a equipe e as configurações.
          </p>
        </div>
      )}

      {isCoordinator && departmentId && user?.id && (
        <SettingsGroup title="Revogar acesso" danger>
          <SettingsRow
            iconClass="fi fi-rr-trash"
            title="Deixar coordenação"
            description="Liberar este departamento no evento"
            tone="danger"
            onClick={() => setPanel("revoke")}
          />
        </SettingsGroup>
      )}

      {panel === "about" && (
        <Modal title="Sobre o aplicativo" onClose={closePanel}>
          <AboutOptions />
        </Modal>
      )}

      {panel === "link" && (
        <Modal title="Link público da escala" onClose={closePanel}>
          {publicScaleLink ? (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-[var(--ef-muted)]">
                Compartilhe a escala geral do departamento com os voluntários.
              </p>
              <div className="rounded-tile bg-[var(--ef-tile)] px-4 py-3">
                <span className="block truncate text-sm text-[var(--ef-text-2)]">{publicScaleLink}</span>
              </div>
              <ShareActions
                url={publicScaleLink}
                message={`Confira a escala do departamento ${departmentName}:`}
                copyLabel="Copiar link"
                shareLabel="link da escala"
              />
            </div>
          ) : (
            <p className="ef-alert ef-alert-warn">
              Este departamento ainda não possui um link público.
            </p>
          )}
        </Modal>
      )}

      {panel === "team" && (
        <Modal title="Equipe e permissões" onClose={closePanel}>
          <div className="max-h-[65vh] space-y-5 overflow-y-auto">
            <p className="text-sm leading-relaxed text-[var(--ef-muted)]">
              Adicione assistentes pelo e-mail cadastrado no sistema.
            </p>

            <form onSubmit={handleAddMember} className="flex gap-2">
              <label htmlFor="team-email" className="sr-only">Email do assistente</label>
              <input
                id="team-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="email@exemplo.com"
                className="ef-input min-w-0 flex-1"
              />
              <button
                type="submit"
                disabled={addingMember || !email.trim()}
                className="ef-btn ef-btn-primary shrink-0 disabled:opacity-50"
              >
                {addingMember ? "Adicionando..." : "Adicionar"}
              </button>
            </form>

            {teamError && (
              <p role="alert" className="ef-alert ef-alert-danger">
                {teamError}
              </p>
            )}
            {teamNotice && (
              <p role="status" className="ef-alert ef-alert-ok">
                {teamNotice}
              </p>
            )}

            <div className="divide-y divide-[var(--ef-border)]">
              {members.map((member) => (
                <div key={member.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium text-[var(--ef-text)]">
                      {member.profiles?.email || "Usuário"}
                    </p>
                    <span className="ef-badge ef-badge-neutral mt-1 !text-[11px]">
                      {member.role}
                    </span>
                  </div>
                  {member.role !== "coordenador" && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(member.id)}
                      className="rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--ef-danger-ink)] transition hover:bg-[var(--ef-danger-tint)]"
                    >
                      Remover
                    </button>
                  )}
                </div>
              ))}
              {members.length === 0 && (
                <p className="py-6 text-center text-sm text-[var(--ef-muted)]">Nenhum membro encontrado.</p>
              )}
            </div>
          </div>
        </Modal>
      )}

      {panel === "revoke" && departmentId && user?.id && (
        <Modal title="Zona de risco" onClose={closePanel}>
          <RevokeOptions
            departmentId={departmentId}
            departmentName={departmentName}
            userId={user.id}
            onRevoked={handleRevoked}
          />
        </Modal>
      )}
    </div>
  );
}
