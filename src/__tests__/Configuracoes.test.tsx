import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Configuracoes from "../pages/Configuracoes";
import { ThemeProvider } from "../context/ThemeContext";

vi.mock("../context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../services/departmentService", () => ({
  findProfileByEmail: vi.fn(),
  addDepartmentMember: vi.fn(),
  listDepartmentMembers: vi.fn().mockResolvedValue([]),
  removeDepartmentMember: vi.fn(),
  revokeDepartmentCoordinator: vi.fn().mockResolvedValue(undefined),
}));

import { useAuth } from "../context/AuthContext";
import {
  findProfileByEmail,
  addDepartmentMember,
  listDepartmentMembers,
  revokeDepartmentCoordinator,
} from "../services/departmentService";

const coordinatorAuth = {
  user: { id: "user-1" },
  activeDepartment: {
    id: "dm-1",
    role: "coordenador",
    department: {
      id: "dept-1",
      name: "Indicadores",
      slug: "indicadores",
    },
  },
  selectDepartment: vi.fn(),
  refreshSession: vi.fn().mockResolvedValue([]),
  refreshDepartments: vi.fn().mockResolvedValue([]),
};

beforeEach(() => {
  vi.clearAllMocks();
  (listDepartmentMembers as any).mockResolvedValue([]);
  (revokeDepartmentCoordinator as any).mockResolvedValue(undefined);
  Object.defineProperty(window.navigator, "clipboard", {
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
    configurable: true,
  });
});

function renderConfiguracoes() {
  return render(
    <MemoryRouter>
      <ThemeProvider>
        <Configuracoes />
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe("Configuracoes", () => {
  it("blocks access for non-coordinators", () => {
    (useAuth as any).mockReturnValue({
      ...coordinatorAuth,
      activeDepartment: { ...coordinatorAuth.activeDepartment, role: "assistente" },
    });
    renderConfiguracoes();
    expect(screen.getByText("Acesso restrito a coordenadores")).toBeDefined();
    expect(screen.queryByText("Equipe e permissões")).toBeNull();

    const appearanceLink = screen.getByRole("link", { name: /Aparência/ });
    expect(appearanceLink.getAttribute("href")).toBe("/configuracoes/aparencia");
  });

  it("renderiza as opções como lista e abre a equipe em modal", async () => {
    (useAuth as any).mockReturnValue(coordinatorAuth);
    renderConfiguracoes();

    expect(screen.getByText("Equipe e permissões")).toBeDefined();
    fireEvent.click(screen.getByText("Equipe e permissões"));

    const dialog = await screen.findByRole("dialog", { name: "Equipe e permissões" });
    expect(within(dialog).getByPlaceholderText("email@exemplo.com")).toBeDefined();
  });

  it("exibe a versão em modal e leva a política para a página dedicada", () => {
    (useAuth as any).mockReturnValue(coordinatorAuth);
    renderConfiguracoes();

    fireEvent.click(screen.getByRole("button", { name: /Sobre o aplicativo/ }));
    const dialog = screen.getByRole("dialog", { name: "Sobre o aplicativo" });
    expect(within(dialog).getByText("Versão do aplicativo")).toBeDefined();
    expect(within(dialog).getByText("1.3.2")).toBeDefined();

    const policyLink = screen.getByRole("link", { name: /Política de Privacidade/ });
    expect(policyLink.getAttribute("href")).toBe("/politica-de-privacidade");
  });

  it("abre o link público da escala em modal compartilhável", () => {
    (useAuth as any).mockReturnValue(coordinatorAuth);
    renderConfiguracoes();

    fireEvent.click(screen.getByRole("button", { name: /Link público da escala/ }));
    const dialog = screen.getByRole("dialog", { name: "Link público da escala" });
    expect(within(dialog).getByText(/indicadores\/escala/)).toBeDefined();
    expect(
      within(dialog).getByRole("link", { name: "Compartilhar link da escala no WhatsApp" })
    ).toBeDefined();
  });

  it("copies the public scale link to clipboard", async () => {
    (useAuth as any).mockReturnValue(coordinatorAuth);
    renderConfiguracoes();

    fireEvent.click(screen.getByRole("button", { name: /Link público da escala/ }));
    const dialog = screen.getByRole("dialog", { name: "Link público da escala" });
    fireEvent.click(within(dialog).getByText("Copiar link"));

    await waitFor(() => {
      expect(window.navigator.clipboard.writeText).toHaveBeenCalledWith(
        expect.stringContaining("/indicadores/escala")
      );
      expect(screen.getByText("Copiado!")).toBeDefined();
    });
  });

  it("shows fallback when department has no slug", () => {
    (useAuth as any).mockReturnValue({
      ...coordinatorAuth,
      activeDepartment: {
        ...coordinatorAuth.activeDepartment,
        department: { id: "dept-1", name: "Indicadores", slug: null },
      },
    });
    renderConfiguracoes();
    fireEvent.click(screen.getByRole("button", { name: /Link público da escala/ }));
    expect(
      screen.getByText("Este departamento ainda não possui um link público.")
    ).toBeDefined();
  });

  it("lists existing members with roles", async () => {
    (useAuth as any).mockReturnValue(coordinatorAuth);
    (listDepartmentMembers as any).mockResolvedValue([
      { id: "dm-1", role: "coordenador", profiles: { email: "coord@example.com" } },
      { id: "dm-2", role: "assistente", profiles: { email: "assist@example.com" } },
    ]);
    renderConfiguracoes();
    fireEvent.click(screen.getByText("Equipe e permissões"));
    await waitFor(() => {
      expect(screen.getByText("coord@example.com")).toBeDefined();
      expect(screen.getByText("assist@example.com")).toBeDefined();
    });
  });

  it("adds an assistant by email", async () => {
    (useAuth as any).mockReturnValue(coordinatorAuth);
    (findProfileByEmail as any).mockResolvedValue({ id: "user-2", email: "assist@example.com" });
    (addDepartmentMember as any).mockResolvedValue();
    (listDepartmentMembers as any).mockResolvedValue([
      { id: "dm-2", role: "assistente", profiles: { email: "assist@example.com" } },
    ]);
    renderConfiguracoes();
    fireEvent.click(screen.getByText("Equipe e permissões"));
    const input = screen.getByPlaceholderText("email@exemplo.com");
    fireEvent.change(input, { target: { value: "assist@example.com" } });
    fireEvent.click(screen.getByText("Adicionar"));
    await waitFor(() => {
      expect(findProfileByEmail).toHaveBeenCalledWith("assist@example.com");
      expect(addDepartmentMember).toHaveBeenCalledWith("dept-1", "user-2", "assistente");
      expect(screen.getByText("Assistente adicionado com sucesso!")).toBeDefined();
    });
  });

  it("shows error when the email is not found", async () => {
    (useAuth as any).mockReturnValue(coordinatorAuth);
    (findProfileByEmail as any).mockResolvedValue(null);
    renderConfiguracoes();
    fireEvent.click(screen.getByText("Equipe e permissões"));
    const input = screen.getByPlaceholderText("email@exemplo.com");
    fireEvent.change(input, { target: { value: "nobody@example.com" } });
    fireEvent.click(screen.getByText("Adicionar"));
    await waitFor(() => {
      expect(screen.getByText("Nenhum usuário encontrado com este e-mail.")).toBeDefined();
    });
    expect(addDepartmentMember).not.toHaveBeenCalled();
  });

  it("concentra a revogação no modal Revogar acesso, com confirmação em duas etapas", async () => {
    (useAuth as any).mockReturnValue(coordinatorAuth);
    renderConfiguracoes();

    expect(screen.getByText("Revogar acesso")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /Deixar coordenação/ }));

    const dialog = screen.getByRole("dialog", { name: "Revogar acesso" });
    expect(within(dialog).getByText(/Essa ação não pode ser desfeita/)).toBeDefined();

    fireEvent.click(within(dialog).getByRole("button", { name: "Revogar acesso de coordenador" }));

    const confirmButton = within(dialog).getByRole("button", { name: "Confirmar revogação" }) as HTMLButtonElement;
    expect(confirmButton.disabled).toBe(true);

    fireEvent.change(within(dialog).getByRole("textbox", { name: /digite o nome do departamento/i }), {
      target: { value: "Indicadores" },
    });
    expect(confirmButton.disabled).toBe(false);
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(revokeDepartmentCoordinator).toHaveBeenCalledWith("dept-1", "user-1");
    });
    expect(coordinatorAuth.selectDepartment).toHaveBeenCalledWith(null);
  });
});
