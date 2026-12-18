import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../hooks/useTheme";
import { THEME_OPTIONS } from "../context/theme";
import type { AuthUser } from "../services/api";

type MenuPlacement = "header" | "sidebar" | "nav";

interface UserMenuProps {
  user: AuthUser;
  onLogout: () => void;
  /** Onde o avatar é renderizado — define para qual lado o menu abre. */
  placement?: MenuPlacement;
  /** Ação de "Trocar evento"; quando ausente, o item não é exibido. */
  onSwitchEvent?: () => void;
}

/** Iniciais do avatar: primeiro + último nome (ou as 2 primeiras do e-mail). */
export function getUserInitials(user: Pick<AuthUser, "name" | "email">): string {
  const name = (user.name || "").trim();
  if (!name) return (user.email || "?").slice(0, 2).toUpperCase();
  const parts = name.split(/\s+/);
  const initials =
    parts[0].charAt(0) + (parts.length > 1 ? parts[parts.length - 1].charAt(0) : "");
  return initials.toUpperCase();
}

/** Abertura do menu (popover) conforme a posição do avatar no desktop. */
const MENU_POSITION: Record<MenuPlacement, string> = {
  header: "right-0 top-full mt-2",
  sidebar: "left-0 bottom-full mb-2",
  // No mobile o avatar não usa popover: vira bottom sheet (ver isNavSheet).
  nav: "right-0 bottom-full mb-2",
};

/**
 * Avatar no shell → menu "Conta": identidade, Perfil, Trocar evento, Tema
 * (submenu), Sobre, Equipe, Política de Privacidade, Revogar acesso e Sair.
 *
 * No desktop (header/sidebar) abre como popover ancorado no avatar. Na barra
 * inferior do mobile (`placement="nav"`) abre como **bottom sheet** — igual à
 * opção "Mais" — portalizado no `<body>` (a nav tem `backdrop-filter`, que
 * criaria contexto de contenção para `position: fixed`).
 */
export default function UserMenu({
  user,
  onLogout,
  placement = "header",
  onSwitchEvent,
}: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [themePos, setThemePos] = useState({ left: 0, top: 0 });
  const rootRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const themeItemRef = useRef<HTMLButtonElement>(null);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  const { profile, activeDepartment } = useAuth();
  const { preference, theme, setPreference } = useTheme();

  const departmentId = activeDepartment?.department?.id || activeDepartment?.id || null;
  const canManageDepartment = activeDepartment?.role === "coordenador" && Boolean(departmentId);

  // Fecha ao clicar fora ou pressionar Escape. O submenu de tema e o bottom
  // sheet moram fora do componente (portal no <body>), por isso são checados.
  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      if (sheetRef.current?.contains(target)) return;
      if (themeMenuRef.current?.contains(target)) return;
      setOpen(false);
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

  // O submenu acompanha o estado do menu principal.
  useEffect(() => {
    if (!open) setThemeOpen(false);
  }, [open]);

  // Posiciona o submenu fixo ao lado do item "Tema": à direita quando há
  // espaço (desktop) e sobre o próprio menu quando a tela é estreita
  // (mobile), evitando que o submenu seja recortado ou saia da viewport.
  useLayoutEffect(() => {
    if (!themeOpen) return;
    function reposition() {
      const trigger = themeItemRef.current;
      const panel = themeMenuRef.current;
      if (!trigger || !panel) return;
      const rect = trigger.getBoundingClientRect();
      const gap = 8;
      const margin = 12;
      const width = panel.offsetWidth;
      const height = panel.offsetHeight;
      const fitsRight = window.innerWidth - rect.right >= width + gap + margin;
      const maxLeft = Math.max(margin, window.innerWidth - width - margin);
      const maxTop = Math.max(margin, window.innerHeight - height - margin);
      const left = fitsRight
        ? Math.min(rect.right + gap, maxLeft)
        : Math.min(Math.max(margin, rect.left), maxLeft);
      // À direita alinha com a linha "Tema"; sem espaço, abre logo abaixo da
      // linha, cobrindo os itens seguintes do menu.
      const below = rect.bottom + gap;
      const top = fitsRight
        ? Math.min(Math.max(margin, rect.top), maxTop)
        : below <= maxTop
          ? below
          : Math.min(Math.max(margin, rect.top), maxTop);
      setThemePos({ left, top });
    }
    reposition();
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [themeOpen]);

  const displayName = profile?.name || user.name || user.email;
  const themeLabel =
    preference === "system" ? "Automático" : preference === "dark" ? "Escuro" : "Claro";
  const isSidebar = placement === "sidebar";
  const isNavSheet = placement === "nav";

  // Conteúdo do menu — compartilhado entre o popover (desktop) e o bottom
  // sheet do mobile.
  const menuContent = (
    <>
      <div className="flex items-center gap-3 px-3 py-2.5">
        <span aria-hidden="true" className="ef-avatar h-9 w-9 text-xs">
          {getUserInitials(user)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[var(--ef-text)]">{displayName}</p>
          <p className="truncate text-xs text-[var(--ef-muted)]">{user.email}</p>
        </div>
      </div>

      <div className="my-1 border-t border-[var(--ef-border)]" />

      <Link
        to="/conta/perfil"
        role="menuitem"
        onClick={() => setOpen(false)}
        className="ef-menu-item"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4 shrink-0">
          <circle cx="12" cy="8" r="4" />
          <path strokeLinecap="round" d="M4 20c0-3.3 3.6-6 8-6s8 2.7 8 6" />
        </svg>
        Perfil
      </Link>

      {onSwitchEvent && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setOpen(false);
            onSwitchEvent();
          }}
          className="ef-menu-item"
        >
          <i className="fi fi-rr-exchange text-base" aria-hidden="true" />
          Trocar evento
        </button>
      )}

      <div className="my-1 border-t border-[var(--ef-border)]" />

      <button
        ref={themeItemRef}
        type="button"
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={themeOpen}
        onClick={() => setThemeOpen((current) => !current)}
        className="ef-menu-item"
      >
        {theme === "dark" ? (
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4 shrink-0">
            <circle cx="12" cy="12" r="4" />
            <path strokeLinecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l-1.42-1.42m11.3-11.3-1.42 1.42" />
          </svg>
        ) : (
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4 shrink-0">
            <path strokeLinecap="round" strokeLinejoin="round" d="M20.2 15.2A8.4 8.4 0 0 1 8.8 3.8 8.5 8.5 0 1 0 20.2 15.2Z" />
          </svg>
        )}
        Tema
        <span className="ml-auto flex items-center gap-2 text-xs text-[var(--ef-faint)]">
          {themeLabel}
          <i className="fi fi-rr-angle-right text-sm" aria-hidden="true" />
        </span>
      </button>

      <div className="my-1 border-t border-[var(--ef-border)]" />

      <Link
        to="/conta/sobre"
        role="menuitem"
        onClick={() => setOpen(false)}
        className="ef-menu-item"
      >
        <i className="fi fi-rr-info text-base" aria-hidden="true" />
        Sobre o aplicativo
      </Link>

      {canManageDepartment && (
        <Link
          to="/conta/equipe"
          role="menuitem"
          onClick={() => setOpen(false)}
          className="ef-menu-item"
        >
          <i className="fi fi-rr-users text-base" aria-hidden="true" />
          Equipe e permissões
        </Link>
      )}

      <Link
        to="/politica-de-privacidade"
        role="menuitem"
        onClick={() => setOpen(false)}
        className="ef-menu-item"
      >
        <i className="fi fi-rr-shield-check text-base" aria-hidden="true" />
        Política de Privacidade
      </Link>

      {canManageDepartment && (
        <Link
          to="/conta/revogar"
          role="menuitem"
          onClick={() => setOpen(false)}
          className="ef-menu-item !text-[var(--ef-danger-ink)] hover:!bg-[var(--ef-danger-tint)]"
        >
          <i className="fi fi-rr-trash text-base" aria-hidden="true" />
          Revogar acesso
        </Link>
      )}

      <div className="my-1 border-t border-[var(--ef-border)]" />

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setOpen(false);
          onLogout();
        }}
        className="ef-menu-item !text-[var(--ef-danger-ink)] hover:!bg-[var(--ef-danger-tint)]"
      >
        <i className="fi fi-rr-sign-out-alt text-base" aria-hidden="true" />
        Sair
      </button>
    </>
  );

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Abrir menu de ${displayName}`}
        className={
          isSidebar
            ? "ef-menu-item w-full"
            : "ef-avatar h-10 w-10 cursor-pointer text-sm transition hover:opacity-90"
        }
      >
        {isSidebar ? (
          <>
            <span aria-hidden="true" className="ef-avatar h-8 w-8 shrink-0 text-xs">
              {getUserInitials(user)}
            </span>
            <span className="min-w-0 flex-1 truncate">{displayName}</span>
            <i className="fi fi-rr-settings text-base text-[var(--ef-faint)]" aria-hidden="true" />
          </>
        ) : (
          getUserInitials(user)
        )}
      </button>

      {/* Desktop (header/sidebar): popover ancorado no avatar. */}
      {open && !isNavSheet && (
        <div
          role="menu"
          aria-label="Menu do usuário"
          className={`ef-menu absolute z-50 ${MENU_POSITION[placement]} max-h-[calc(100dvh_-_5.5rem)] w-64 overflow-y-auto p-2`}
        >
          {menuContent}
        </div>
      )}

      {/* Mobile (avatar na barra inferior): bottom sheet igual à opção "Mais"
          — sobe de baixo para cima, portalizado no <body>. */}
      {open &&
        isNavSheet &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu do usuário"
            className="ap-more-sheet"
          >
            <button
              type="button"
              aria-label="Fechar menu do usuário"
              className="ap-more-sheet-backdrop"
              onClick={() => setOpen(false)}
            />
            <div ref={sheetRef} className="ef-sheet ap-more-sheet-panel">
              <button
                type="button"
                aria-label="Deslizar para fechar"
                onClick={() => setOpen(false)}
                className="flex w-full justify-center py-1"
              >
                <span className="ef-sheet-handle" aria-hidden="true" />
              </button>
              <div role="menu" aria-label="Menu do usuário" className="p-1">
                {menuContent}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Submenu "Tema": fixo no viewport (portal) para não ser recortado pelo
          menu com rolagem nem pelo `backdrop-filter` do header. */}
      {open &&
        themeOpen &&
        createPortal(
          <div
            ref={themeMenuRef}
            role="menu"
            aria-label="Tema"
            className="ef-menu fixed z-[10040] w-44 p-1.5"
            style={{ left: themePos.left, top: themePos.top }}
          >
            {THEME_OPTIONS.map((option) => {
              const checked = preference === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={checked}
                  onClick={() => setPreference(option.value)}
                  className="ef-menu-item"
                >
                  <i className={`${option.iconClass} text-base`} aria-hidden="true" />
                  {option.label}
                  {checked && (
                    <i className="fi fi-rr-check ml-auto text-base text-[var(--ef-accent-strong)]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
