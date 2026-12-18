import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  findProfileByEmail,
  addDepartmentMember,
  listDepartmentMembers,
  removeDepartmentMember,
} from "../../services/departmentService";
import type { DepartmentMemberRow } from "../../types";

function readErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "message" in err && typeof (err as { message?: unknown }).message === "string") {
    return (err as { message: string }).message;
  }
  return fallback;
}

/** Página "Equipe e permissões" — adicionar e remover assistentes do departamento. */
export default function ContaEquipe() {
  const { activeDepartment, user } = useAuth();
  const departmentId = activeDepartment?.department?.id || activeDepartment?.id || null;
  const isCoordinator = activeDepartment?.role === "coordenador";

  const [members, setMembers] = useState<DepartmentMemberRow[]>([]);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [addingMember, setAddingMember] = useState(false);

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
    setError("");
    setNotice("");
    try {
      const profile = await findProfileByEmail(trimmed);
      if (!profile) {
        setError("Nenhum usuário encontrado com este e-mail.");
        return;
      }
      if (profile.id === user?.id) {
        setError("Você já é membro deste departamento.");
        return;
      }
      await addDepartmentMember(departmentId, profile.id, "assistente");
      setEmail("");
      setNotice("Assistente adicionado com sucesso!");
      const refreshed = await listDepartmentMembers(departmentId);
      setMembers(refreshed);
    } catch (err) {
      setError(readErrorMessage(err, "Erro ao adicionar membro."));
    } finally {
      setAddingMember(false);
    }
  }

  async function handleRemoveMember(membershipId: string) {
    setError("");
    setNotice("");
    try {
      await removeDepartmentMember(membershipId);
      setMembers((current) => current.filter((member) => member.id !== membershipId));
      setNotice("Membro removido.");
    } catch (err) {
      setError(readErrorMessage(err, "Erro ao remover membro."));
    }
  }

  if (!departmentId) {
    return (
      <div className="ef-card mx-auto max-w-2xl p-6 text-center">
        <div className="ef-empty-icon mx-auto !bg-[var(--ef-hover)] text-2xl">
          <i className="fi fi-rr-lock" />
        </div>
        <h2 className="ef-h2 mt-4">Selecione um departamento</h2>
        <p className="mt-2 text-sm text-[var(--ef-muted)]">
          A equipe é gerenciada por departamento. Escolha um departamento para continuar.
        </p>
      </div>
    );
  }

  if (!isCoordinator) {
    return (
      <div className="ef-card mx-auto max-w-2xl p-6 text-center">
        <div className="ef-empty-icon mx-auto !bg-[var(--ef-hover)] text-2xl">
          <i className="fi fi-rr-lock" />
        </div>
        <h2 className="ef-h2 mt-4">Acesso restrito a coordenadores</h2>
        <p className="mt-2 text-sm text-[var(--ef-muted)]">
          Somente o coordenador do departamento pode gerenciar a equipe.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="ef-card p-5 md:p-6">
        <p className="text-sm leading-relaxed text-[var(--ef-muted)]">
          Adicione assistentes pelo e-mail cadastrado no sistema.
        </p>

        <form onSubmit={handleAddMember} className="mt-4 flex gap-2">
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

        {error && (
          <p role="alert" className="ef-alert ef-alert-danger mt-4">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="ef-alert ef-alert-ok mt-4">
            {notice}
          </p>
        )}

        <div className="mt-4 divide-y divide-[var(--ef-border)]">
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
    </div>
  );
}
