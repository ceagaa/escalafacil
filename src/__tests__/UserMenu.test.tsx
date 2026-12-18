import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import UserMenu, { getUserInitials } from "../components/UserMenu";
import { ThemeProvider } from "../context/ThemeContext";

vi.mock("../context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from "../context/AuthContext";

const user = { id: "u-1", email: "ana.silva@example.com", name: "Ana Silva" };
const refreshSession = vi.fn().mockResolvedValue([]);

function renderUserMenu(onLogout = vi.fn(), props: Record<string, unknown> = {}) {
  render(
    <MemoryRouter>
      <ThemeProvider>
        <UserMenu user={user} onLogout={onLogout} {...props} />
      </ThemeProvider>
    </MemoryRouter>
  );
  return onLogout;
}

function openMenu() {
  fireEvent.click(screen.getByRole("button", { name: "Abrir menu de Ana Silva" }));
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.removeItem("escalafacil_theme");
  (useAuth as any).mockReturnValue({ profile: { name: "Ana Silva" }, refreshSession });
});

describe("getUserInitials", () => {
  it("usa primeiro e último nome", () => {
    expect(getUserInitials({ name: "Ana Silva", email: "a@b.c" })).toBe("AS");
    expect(getUserInitials({ name: "Maria da Silva Santos", email: "a@b.c" })).toBe("MS");
  });

  it("usa as duas primeiras letras do e-mail quando não há nome", () => {
    expect(getUserInitials({ name: null, email: "joao@example.com" })).toBe("JO");
    expect(getUserInitials({ name: "  ", email: "joao@example.com" })).toBe("JO");
  });
});

describe("UserMenu", () => {
  it("mostra as iniciais no avatar", () => {
    renderUserMenu();
    (expect(screen.getByRole("button", { name: "Abrir menu de Ana Silva" })) as any).toHaveTextContent("AS");
  });

  it("abre o menu com identidade, Perfil, Tema e Sair", () => {
    renderUserMenu();
    openMenu();

    (expect(screen.getByRole("menu", { name: "Menu do usuário" })) as any).toBeInTheDocument();
    (expect(screen.getByRole("menuitem", { name: /Perfil/ })) as any).toBeInTheDocument();
    (expect(screen.getByRole("menuitem", { name: /Tema/ })) as any).toBeInTheDocument();
    (expect(screen.getByRole("menuitem", { name: /Sair/ })) as any).toBeInTheDocument();
    // cabeçalho com identidade
    (expect(screen.getByText("ana.silva@example.com")) as any).toBeInTheDocument();
  });

  it("leva Perfil, Sobre e Política para as páginas correspondentes", () => {
    renderUserMenu();
    openMenu();

    expect(
      (screen.getByRole("menuitem", { name: /Perfil/ }) as HTMLAnchorElement).getAttribute("href")
    ).toBe("/conta/perfil");
    expect(
      (screen.getByRole("menuitem", { name: /Sobre o aplicativo/ }) as HTMLAnchorElement).getAttribute("href")
    ).toBe("/conta/sobre");
    expect(
      (screen.getByRole("menuitem", { name: /Política de Privacidade/ }) as HTMLAnchorElement).getAttribute("href")
    ).toBe("/politica-de-privacidade");
  });

  it("não oferece Aparência nem Link público da escala", () => {
    renderUserMenu();
    openMenu();

    expect(screen.queryByRole("menuitem", { name: /Aparência/ })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: /Link público da escala/ })).toBeNull();
  });

  it("oculta as opções de coordenação de quem não é coordenador", () => {
    renderUserMenu();
    openMenu();

    expect(screen.queryByRole("menuitem", { name: /Equipe e permissões/ })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: /Revogar acesso/ })).toBeNull();
  });

  it("mostra as opções de coordenação para o coordenador", () => {
    (useAuth as any).mockReturnValue({
      profile: { name: "Ana Silva" },
      refreshSession,
      activeDepartment: {
        id: "dm-1",
        role: "coordenador",
        department: { id: "dept-1", name: "Indicadores", slug: "indicadores" },
      },
    });
    renderUserMenu();
    openMenu();

    expect(
      (screen.getByRole("menuitem", { name: /Equipe e permissões/ }) as HTMLAnchorElement).getAttribute("href")
    ).toBe("/conta/equipe");
    expect(
      (screen.getByRole("menuitem", { name: /Revogar acesso/ }) as HTMLAnchorElement).getAttribute("href")
    ).toBe("/conta/revogar");
  });

  it("Trocar evento executa a ação e fecha o menu", () => {
    const onSwitchEvent = vi.fn();
    renderUserMenu(vi.fn(), { onSwitchEvent });
    openMenu();

    fireEvent.click(screen.getByRole("menuitem", { name: /Trocar evento/ }));
    expect(onSwitchEvent).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("oculta Trocar evento quando não há ação configurada", () => {
    renderUserMenu();
    openMenu();
    expect(screen.queryByRole("menuitem", { name: /Trocar evento/ })).toBeNull();
  });

  it("fecha com Escape", () => {
    renderUserMenu();
    openMenu();
    (expect(screen.getByRole("menu")) as any).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("fecha ao clicar fora", () => {
    renderUserMenu();
    openMenu();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("Sair chama onLogout e fecha o menu", () => {
    const onLogout = renderUserMenu();
    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: /Sair/ }));

    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("Tema abre o submenu com as três opções e aplica a escolha", async () => {
    renderUserMenu();
    openMenu();

    fireEvent.click(screen.getByRole("menuitem", { name: /Tema/ }));

    const submenu = screen.getByRole("menu", { name: "Tema" });
    expect(within(submenu).getByRole("menuitemradio", { name: /Automático/ })).toBeInTheDocument();
    expect(within(submenu).getByRole("menuitemradio", { name: /Claro/ })).toBeInTheDocument();
    expect(within(submenu).getByRole("menuitemradio", { name: /Escuro/ })).toBeInTheDocument();
    expect(
      within(submenu).getByRole("menuitemradio", { name: /Automático/ }).getAttribute("aria-checked")
    ).toBe("true");

    fireEvent.click(within(submenu).getByRole("menuitemradio", { name: /Escuro/ }));

    await waitFor(() => {
      expect(window.localStorage.getItem("escalafacil_theme")).toBe("dark");
    });
    expect(
      within(submenu).getByRole("menuitemradio", { name: /Escuro/ }).getAttribute("aria-checked")
    ).toBe("true");
    // o menu principal permanece aberto
    expect(screen.getByRole("menu", { name: "Menu do usuário" })).toBeInTheDocument();
  });

  it("fecha o submenu de tema junto com o menu", () => {
    renderUserMenu();
    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: /Tema/ }));
    expect(screen.getByRole("menu", { name: "Tema" })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("no sidebar o menu abre para cima, ancorado no avatar", () => {
    renderUserMenu(vi.fn(), { placement: "sidebar" });
    openMenu();

    const menu = screen.getByRole("menu", { name: "Menu do usuário" });
    expect(menu.className).toContain("bottom-full");
    expect(menu.className).toContain("left-0");
  });

  it("na barra inferior (mobile) abre como bottom sheet subindo de baixo para cima", () => {
    renderUserMenu(vi.fn(), { placement: "nav" });
    openMenu();

    // Sheet portalizado no <body> (igual à opção "Mais"), não popover.
    const sheet = screen.getByRole("dialog", { name: "Menu do usuário" });
    expect(sheet.parentElement).toBe(document.body);
    expect(sheet.className).toContain("ap-more-sheet");

    const panel = within(sheet).getByRole("menu", { name: "Menu do usuário" });
    expect(panel.parentElement?.className).toContain("ef-sheet");
    expect(panel.parentElement?.className).toContain("ap-more-sheet-panel");
    expect(within(sheet).getByRole("button", { name: "Deslizar para fechar" })).toBeInTheDocument();

    // Clicar no backdrop fecha o sheet.
    fireEvent.click(within(sheet).getByRole("button", { name: "Fechar menu do usuário" }));
    expect(screen.queryByRole("menu", { name: "Menu do usuário" })).toBeNull();
  });

  it("no sidebar o gatilho exibe avatar e nome", () => {
    renderUserMenu(vi.fn(), { placement: "sidebar" });
    const trigger = screen.getByRole("button", { name: "Abrir menu de Ana Silva" });
    expect(trigger).toHaveTextContent("AS");
    expect(trigger).toHaveTextContent("Ana Silva");
  });
});
