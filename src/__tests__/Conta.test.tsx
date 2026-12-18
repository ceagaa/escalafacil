import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ReactElement } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ContaPerfil from "../pages/conta/Perfil";
import ContaSobre from "../pages/conta/Sobre";
import ContaEquipe from "../pages/conta/Equipe";
import ContaRevogarAcesso from "../pages/conta/RevogarAcesso";

vi.mock("../context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../services/api", () => ({
  apiPut: vi.fn(),
}));

vi.mock("../services/departmentService", () => ({
  findProfileByEmail: vi.fn(),
  addDepartmentMember: vi.fn(),
  listDepartmentMembers: vi.fn().mockResolvedValue([]),
  removeDepartmentMember: vi.fn(),
  revokeDepartmentCoordinator: vi.fn().mockResolvedValue(undefined),
}));

import { useAuth } from "../context/AuthContext";
import { apiPut } from "../services/api";
import {
  findProfileByEmail,
  addDepartmentMember,
  listDepartmentMembers,
  removeDepartmentMember,
  revokeDepartmentCoordinator,
} from "../services/departmentService";

const coordinatorAuth = {
  user: { id: "user-1", name: "Ana Silva", email: "ana.silva@example.com" },
  profile: { name: "Ana Silva" },
  activeDepartment: {
    id: "dm-1",
    role: "coordenador",
    department: { id: "dept-1", name: "Indicadores", slug: "indicadores" },
  },
  selectDepartment: vi.fn(),
  refreshSession: vi.fn().mockResolvedValue([]),
};

const refreshSession = vi.fn().mockResolvedValue([]);

beforeEach(() => {
  vi.clearAllMocks();
  (listDepartmentMembers as any).mockResolvedValue([]);
  (revokeDepartmentCoordinator as any).mockResolvedValue(undefined);
  (refreshSession as any).mockResolvedValue([]);
  (apiPut as any).mockResolvedValue({ id: "user-1" });
  (useAuth as any).mockReturnValue(coordinatorAuth);
});

function renderPage(page: ReactElement) {
  return render(<MemoryRouter>{page}</MemoryRouter>);
}

describe("ContaPerfil", () => {
  it("exibe identidade e salva o nome via PUT /api/profiles/me", async () => {
    renderPage(<ContaPerfil />);

    expect(screen.getByLabelText("Nome")).toHaveValue("Ana Silva");
    expect(screen.getByLabelText("E-mail")).toHaveValue("ana.silva@example.com");

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Ana Souza" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => {
      expect(apiPut).toHaveBeenCalledWith("/api/profiles/me", { name: "Ana Souza" });
    });
    await waitFor(() => {
      expect(screen.getByText("Perfil atualizado.")).toBeInTheDocument();
    });
  });

  it("desabilita o salvar com nome vazio", () => {
    renderPage(<ContaPerfil />);
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "   " } });
    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
    expect(apiPut).not.toHaveBeenCalled();
  });
});

describe("ContaSobre", () => {
  it("exibe a versão do aplicativo", () => {
    renderPage(<ContaSobre />);
    expect(screen.getByText("Versão do aplicativo")).toBeInTheDocument();
    expect(screen.getByText("2.1.12")).toBeInTheDocument();
  });
});

describe("ContaEquipe", () => {
  it("lista os membros existentes com os papéis", async () => {
    (listDepartmentMembers as any).mockResolvedValue([
      { id: "dm-1", role: "coordenador", profiles: { email: "coord@example.com" } },
      { id: "dm-2", role: "assistente", profiles: { email: "assist@example.com" } },
    ]);
    renderPage(<ContaEquipe />);
    await waitFor(() => {
      expect(screen.getByText("coord@example.com")).toBeDefined();
      expect(screen.getByText("assist@example.com")).toBeDefined();
    });
  });

  it("adiciona um assistente pelo e-mail", async () => {
    (findProfileByEmail as any).mockResolvedValue({ id: "user-2", email: "assist@example.com" });
    (addDepartmentMember as any).mockResolvedValue();
    (listDepartmentMembers as any).mockResolvedValue([
      { id: "dm-2", role: "assistente", profiles: { email: "assist@example.com" } },
    ]);
    renderPage(<ContaEquipe />);

    const input = screen.getByPlaceholderText("email@exemplo.com");
    fireEvent.change(input, { target: { value: "assist@example.com" } });
    fireEvent.click(screen.getByText("Adicionar"));

    await waitFor(() => {
      expect(findProfileByEmail).toHaveBeenCalledWith("assist@example.com");
      expect(addDepartmentMember).toHaveBeenCalledWith("dept-1", "user-2", "assistente");
      expect(screen.getByText("Assistente adicionado com sucesso!")).toBeDefined();
    });
  });

  it("avisa quando o e-mail não corresponde a nenhum usuário", async () => {
    (findProfileByEmail as any).mockResolvedValue(null);
    renderPage(<ContaEquipe />);

    const input = screen.getByPlaceholderText("email@exemplo.com");
    fireEvent.change(input, { target: { value: "nobody@example.com" } });
    fireEvent.click(screen.getByText("Adicionar"));

    await waitFor(() => {
      expect(screen.getByText("Nenhum usuário encontrado com este e-mail.")).toBeDefined();
    });
    expect(addDepartmentMember).not.toHaveBeenCalled();
  });

  it("remove um assistente da lista", async () => {
    (listDepartmentMembers as any).mockResolvedValue([
      { id: "dm-2", role: "assistente", profiles: { email: "assist@example.com" } },
    ]);
    (removeDepartmentMember as any).mockResolvedValue(undefined);
    renderPage(<ContaEquipe />);

    const removeButton = await screen.findByText("Remover");
    fireEvent.click(removeButton);

    await waitFor(() => {
      expect(removeDepartmentMember).toHaveBeenCalledWith("dm-2");
      expect(screen.getByText("Membro removido.")).toBeDefined();
    });
  });

  it("bloqueia o acesso de quem não é coordenador", () => {
    (useAuth as any).mockReturnValue({
      ...coordinatorAuth,
      activeDepartment: { ...coordinatorAuth.activeDepartment, role: "assistente" },
    });
    renderPage(<ContaEquipe />);

    expect(screen.getByText("Acesso restrito a coordenadores")).toBeDefined();
    expect(screen.queryByPlaceholderText("email@exemplo.com")).toBeNull();
    expect(listDepartmentMembers).not.toHaveBeenCalled();
  });
});

describe("ContaRevogarAcesso", () => {
  it("concentra a revogação em duas etapas e revoga o acesso", async () => {
    renderPage(<ContaRevogarAcesso />);

    expect(screen.getByText(/Essa ação não pode ser desfeita/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Revogar acesso de coordenador" }));

    const confirmButton = screen.getByRole("button", { name: "Confirmar revogação" }) as HTMLButtonElement;
    expect(confirmButton.disabled).toBe(true);

    fireEvent.change(screen.getByRole("textbox", { name: /digite o nome do departamento/i }), {
      target: { value: "Indicadores" },
    });
    expect(confirmButton.disabled).toBe(false);
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(revokeDepartmentCoordinator).toHaveBeenCalledWith("dept-1", "user-1");
    });
    expect(coordinatorAuth.selectDepartment).toHaveBeenCalledWith(null);
    expect(coordinatorAuth.refreshSession).toHaveBeenCalled();
  });

  it("permite voltar para a primeira etapa", () => {
    renderPage(<ContaRevogarAcesso />);
    fireEvent.click(screen.getByRole("button", { name: "Revogar acesso de coordenador" }));
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));

    expect(screen.getByText(/Essa ação não pode ser desfeita/)).toBeDefined();
    expect(revokeDepartmentCoordinator).not.toHaveBeenCalled();
  });

  it("bloqueia o acesso de quem não é coordenador", () => {
    (useAuth as any).mockReturnValue({
      ...coordinatorAuth,
      activeDepartment: { ...coordinatorAuth.activeDepartment, role: "assistente" },
    });
    renderPage(<ContaRevogarAcesso />);
    expect(screen.getByText("Acesso restrito a coordenadores")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Revogar acesso de coordenador" })).toBeNull();
  });
});
