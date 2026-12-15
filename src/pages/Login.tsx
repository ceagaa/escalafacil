import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import GoogleLoginButton from "../components/GoogleLoginButton";
import BrandLogo from "../components/BrandLogo";
import { capitalizeFirst } from "../utils/text";

type Mode = "login" | "signup";

function readErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "message" in err && typeof (err as { message?: unknown }).message === "string") {
    return (err as { message: string }).message;
  }
  return fallback;
}

export default function Login() {
  const { user, loading, login, signUp, resetPassword } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [lgpdAccepted, setLgpdAccepted] = useState(false);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--ef-bg)]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--ef-accent)] border-t-transparent" />
          <p className="text-sm text-[var(--ef-muted)]">Carregando...</p>
        </div>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  function switchMode(nextMode: Mode) {
    setMode(nextMode);
    setShowPassword(false);
    setError("");
    setNotice("");
  }

  async function handleLoginSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Preencha e-mail e senha.");
      return;
    }
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(readErrorMessage(err, "Falha ao fazer login. Verifique suas credenciais."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignUpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !email.trim() || !password) {
      setError("Preencha nome, e-mail e senha.");
      return;
    }
    if (password.length < 6) {
      setError("A senha deve ter pelo menos 6 caracteres.");
      return;
    }
    if (!lgpdAccepted) {
      setError("Você precisa aceitar as Políticas de Privacidade e LGPD.");
      return;
    }
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      const data = await signUp(email.trim(), password, capitalizeFirst(name.trim())) as { session?: unknown } | undefined;
      if (data?.session) {
        navigate("/", { replace: true });
        return;
      }
      switchMode("login");
      setNotice("Conta criada! Verifique seu e-mail para confirmar o cadastro e depois faça login.");
    } catch (err) {
      setError(readErrorMessage(err, "Falha ao criar conta. Tente novamente."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotPassword() {
    setError("");
    setNotice("");
    if (!email.trim()) {
      setError("Informe seu e-mail acima para recuperar a senha.");
      return;
    }
    setSubmitting(true);
    try {
      await resetPassword(email.trim());
      setNotice("E-mail de recuperação enviado! Verifique sua caixa de entrada.");
    } catch (err) {
      setError(readErrorMessage(err, "Não foi possível enviar o e-mail de recuperação."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-between gap-6 px-4 py-6">
      {/* Brand Header */}
      <header className="flex flex-col items-center gap-3 pt-6 text-center">
        <h1 className="sr-only">EscalaFácil</h1>
        <BrandLogo className="mx-auto w-44" />
        <p className="text-sm leading-5 text-[var(--ef-muted)]">
          Organize turnos, voluntários e departamentos em um só lugar.
        </p>
      </header>

      <main className="flex flex-col gap-4">
        {/* Segmented tabs */}
        <div role="tablist" aria-label="Modo de acesso" className="ef-tabs">
          <button
            type="button"
            role="tab"
            id="tab-login"
            aria-selected={mode === "login"}
            aria-controls="panel-login"
            onClick={() => switchMode("login")}
            className={`ef-tab ${mode === "login" ? "is-active" : ""}`}
          >
            Login
          </button>
          <button
            type="button"
            role="tab"
            id="tab-cadastro"
            aria-selected={mode === "signup"}
            aria-controls="panel-cadastro"
            onClick={() => switchMode("signup")}
            className={`ef-tab ${mode === "signup" ? "is-active" : ""}`}
          >
            Cadastro
          </button>
        </div>

        <GoogleLoginButton disabled={submitting} />

        {/* Divider */}
        <div className="flex items-center gap-3">
          <span className="h-px flex-1 bg-[var(--ef-border)]" aria-hidden="true" />
          <span className="text-xs leading-4 text-[var(--ef-muted)]">ou com e-mail</span>
          <span className="h-px flex-1 bg-[var(--ef-border)]" aria-hidden="true" />
        </div>

        {mode === "login" ? (
          <form
            id="panel-login"
            role="tabpanel"
            aria-labelledby="tab-login"
            onSubmit={handleLoginSubmit}
            className="flex flex-col gap-4"
          >
            <label className="block">
              <span className="ef-label">E-mail</span>
              <input
                type="email"
                inputMode="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="seu@email.com"
                className="ef-input"
                autoComplete="email"
              />
            </label>

            <div className="flex flex-col">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="login-password"
                  className="text-sm font-semibold leading-5 text-[var(--ef-text)]"
                >
                  Senha
                </label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={submitting}
                  className="text-xs font-medium text-[var(--ef-accent-strong)] transition hover:underline disabled:opacity-50"
                >
                  Esqueci minha senha
                </button>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Sua senha"
                  className="ef-input !pr-12"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-0 flex items-center px-4 text-[var(--ef-faint)] transition hover:text-[var(--ef-text)]"
                >
                  <i className={`fi ${showPassword ? "fi-rr-eye-crossed" : "fi-rr-eye"}`} aria-hidden="true" />
                </button>
              </div>
            </div>

            {error && <p role="alert" className="ef-alert ef-alert-danger">{error}</p>}
            {notice && <p className="ef-alert ef-alert-ok">{notice}</p>}

            <button type="submit" disabled={submitting} className="ef-btn ef-btn-primary ef-btn-block ef-btn-lg">
              {submitting && (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--ef-accent-ink)] border-t-transparent" />
              )}
              {submitting ? "Entrando..." : "Entrar"}
            </button>
          </form>
        ) : (
          <form
            id="panel-cadastro"
            role="tabpanel"
            aria-labelledby="tab-cadastro"
            onSubmit={handleSignUpSubmit}
            className="flex flex-col gap-4"
          >
            <label className="block">
              <span className="ef-label">Nome completo</span>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(capitalizeFirst(event.target.value))}
                placeholder="Seu nome"
                className="ef-input"
                autoComplete="name"
              />
            </label>
            <label className="block">
              <span className="ef-label">E-mail</span>
              <input
                type="email"
                inputMode="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="seu@email.com"
                className="ef-input"
                autoComplete="email"
              />
            </label>
            <label className="block">
              <span className="ef-label">Criar senha</span>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Mínimo de 6 caracteres"
                  className="ef-input !pr-12"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-0 flex items-center px-4 text-[var(--ef-faint)] transition hover:text-[var(--ef-text)]"
                >
                  <i className={`fi ${showPassword ? "fi-rr-eye-crossed" : "fi-rr-eye"}`} aria-hidden="true" />
                </button>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                checked={lgpdAccepted}
                onChange={(e) => setLgpdAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--ef-border)] accent-[var(--ef-accent)]"
              />
              <span className="text-xs leading-4 text-[var(--ef-muted)]">
                Aceito as{" "}
                <Link
                  to="/politica-de-privacidade"
                  onClick={(event) => event.stopPropagation()}
                  className="font-semibold text-[var(--ef-accent-strong)] underline hover:underline"
                >
                  Políticas de Privacidade e LGPD
                </Link>
              </span>
            </label>

            {error && <p role="alert" className="ef-alert ef-alert-danger">{error}</p>}
            {notice && <p className="ef-alert ef-alert-ok">{notice}</p>}

            <button type="submit" disabled={submitting} className="ef-btn ef-btn-primary ef-btn-block ef-btn-lg">
              {submitting && (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--ef-accent-ink)] border-t-transparent" />
              )}
              {submitting ? "Criando conta..." : "Criar conta"}
            </button>
          </form>
        )}
      </main>

      <footer className="pb-1 text-center">
        <p className="text-xs leading-4 text-[var(--ef-muted)]">
          Ao continuar, você concorda com a{" "}
          <Link
            to="/politica-de-privacidade"
            className="font-semibold text-[var(--ef-accent-strong)] hover:underline"
          >
            Política de Privacidade
          </Link>
          .
        </p>
      </footer>
    </div>
  );
}
