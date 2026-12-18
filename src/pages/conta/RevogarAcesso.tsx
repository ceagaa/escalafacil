import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { revokeDepartmentCoordinator } from "../../services/departmentService";

function readErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "message" in err && typeof (err as { message?: unknown }).message === "string") {
    return (err as { message: string }).message;
  }
  return fallback;
}

/** Página "Revogar acesso" — confirmação em duas etapas para deixar a coordenação. */
export default function ContaRevogarAcesso() {
  const navigate = useNavigate();
  const { activeDepartment, user, selectDepartment, refreshSession } = useAuth();
  const departmentId = activeDepartment?.department?.id || activeDepartment?.id || null;
  const departmentName = activeDepartment?.department?.name || "";
  const isCoordinator = activeDepartment?.role === "coordenador";
  const userId = user?.id;

  const [step, setStep] = useState(1);
  const [confirmName, setConfirmName] = useState("");
  const [revoking, setRevoking] = useState(false);
  const [error, setError] = useState("");

  const canConfirm = departmentName.trim().length > 0 && confirmName.trim() === departmentName;

  async function handleRevoke() {
    if (!departmentId || !userId) return;
    setRevoking(true);
    setError("");
    try {
      await revokeDepartmentCoordinator(departmentId, userId);
      selectDepartment(null);
      await refreshSession();
      navigate("/");
    } catch (err) {
      setError(readErrorMessage(err, "Erro ao revogar coordenação."));
    } finally {
      setRevoking(false);
    }
  }

  if (!departmentId || !userId || !isCoordinator) {
    return (
      <div className="ef-card mx-auto max-w-2xl p-6 text-center">
        <div className="ef-empty-icon mx-auto !bg-[var(--ef-hover)] text-2xl">
          <i className="fi fi-rr-lock" />
        </div>
        <h2 className="ef-h2 mt-4">Acesso restrito a coordenadores</h2>
        <p className="mt-2 text-sm text-[var(--ef-muted)]">
          Somente o coordenador do departamento pode liberar a coordenação.
        </p>
      </div>
    );
  }

  if (step === 1) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="ef-card p-5 md:p-6">
          <p className="text-sm leading-relaxed text-[var(--ef-text-2)]">
            Você deixará de coordenar{" "}
            <strong className="font-semibold text-[var(--ef-text)]">{departmentName}</strong> e
            perderá acesso ao painel deste departamento. Essa ação não pode ser desfeita.
          </p>
          {error && (
            <p role="alert" className="ef-alert ef-alert-danger mt-4">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={() => { setConfirmName(""); setStep(2); }}
            className="ef-btn ef-btn-danger mt-5 w-full sm:w-auto"
          >
            Revogar acesso de coordenador
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="ef-card p-5 md:p-6">
        <h2 className="ef-h3">Confirmação final</h2>
        <label htmlFor="revoke-dept-name" className="mt-4 block text-sm leading-relaxed text-[var(--ef-text-2)]">
          Para confirmar, digite o nome do departamento:
        </label>
        <input
          id="revoke-dept-name"
          type="text"
          value={confirmName}
          onChange={(event) => setConfirmName(event.target.value)}
          placeholder={departmentName}
          className="ef-input mt-2"
          autoFocus
        />
        <p className="mt-2 text-xs text-[var(--ef-muted)]">
          Digite <strong className="font-semibold text-[var(--ef-text)]">{departmentName}</strong>{" "}
          exatamente como aparece.
        </p>
        {error && (
          <p role="alert" className="ef-alert ef-alert-danger mt-4">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={handleRevoke}
            disabled={!canConfirm || revoking}
            className="ef-btn ef-btn-danger w-full disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
          >
            {revoking ? "Revogando..." : "Confirmar revogação"}
          </button>
          <button
            type="button"
            onClick={() => setStep(1)}
            className="ef-btn ef-btn-outline w-full sm:w-auto"
          >
            Voltar
          </button>
        </div>
      </div>
    </div>
  );
}
