import { useState, type FormEvent } from "react";
import { useAuth } from "../../context/AuthContext";
import { apiPut } from "../../services/api";
import { sanitizeError } from "../../utils/errors";
import { capitalizeFirst } from "../../utils/text";
import { getUserInitials } from "../../components/UserMenu";

/** Página "Meu perfil" — mostra e permite editar o nome (PUT /api/profiles/me). */
export default function ContaPerfil() {
  const { user, profile, refreshSession } = useAuth();
  const [name, setName] = useState(profile?.name ?? user?.name ?? "");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = capitalizeFirst(name.trim());
    if (!trimmed) {
      setError("Informe o seu nome.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiPut("/api/profiles/me", { name: trimmed });
      await refreshSession();
      setNotice("Perfil atualizado.");
    } catch (err) {
      setError(sanitizeError(err, "update"));
    } finally {
      setSaving(false);
    }
  }

  if (!user) return null;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="ef-card p-5 md:p-6">
        <div className="flex items-center gap-4">
          <span aria-hidden="true" className="ef-avatar h-14 w-14 text-lg">
            {getUserInitials(user)}
          </span>
          <div className="min-w-0">
            <p className="ef-h3 truncate">{name.trim() || user.email}</p>
            <p className="truncate text-sm text-[var(--ef-muted)]">{user.email}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block" htmlFor="profile-name">
            <span className="ef-label">Nome</span>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(event) => setName(capitalizeFirst(event.target.value))}
              autoComplete="name"
              className="ef-input"
            />
          </label>

          <label className="block" htmlFor="profile-email">
            <span className="ef-label">E-mail</span>
            <input
              id="profile-email"
              type="email"
              value={user.email}
              readOnly
              disabled
              className="ef-input cursor-not-allowed"
            />
          </label>

          {error && (
            <p role="alert" className="ef-alert ef-alert-danger">{error}</p>
          )}
          {notice && (
            <p role="status" className="ef-alert ef-alert-ok">{notice}</p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="ef-btn ef-btn-primary disabled:opacity-50"
            >
              {saving ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
