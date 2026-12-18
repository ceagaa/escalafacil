import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mockFetchEventDepartments = vi.hoisted(() => vi.fn());
const mockNavigate = vi.hoisted(() => vi.fn());
const mockApiGet = vi.hoisted(() => vi.fn().mockResolvedValue({ volunteers: 2, shifts: 2 }));

vi.mock("../services/api", async (importOriginal) => {
  const actual = await importOriginal<any>();
  return { ...actual, apiGet: mockApiGet };
});

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<any>();
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock("../context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../services/departmentService", () => ({
  createDepartment: vi.fn(),
  linkUserAsCoordinator: vi.fn(),
  claimDepartmentForEvento: vi.fn(),
  getEventoDepartmentOwner: vi.fn().mockResolvedValue(null),
  revokeDepartmentCoordinator: vi.fn(),
}));

vi.mock("../services/eventService", () => ({
  linkDepartmentToEvento: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../context/EventContext", () => ({
  useEvent: vi.fn(),
}));

vi.mock("../components/ConfirmModal", () => ({
  __esModule: true,
  default: ({ title, message, onCancel, onConfirm }: any) => (
    <div data-testid="confirm-modal">
      <p>{title}</p>
      <p>{message}</p>
      <button onClick={onCancel}>Cancelar</button>
      <button onClick={onConfirm}>Confirmar</button>
    </div>
  ),
}));

import Dashboard from "../pages/Dashboard";
import { useAuth } from "../context/AuthContext";
import { useEvent } from "../context/EventContext";
import { claimDepartmentForEvento, getEventoDepartmentOwner, revokeDepartmentCoordinator } from "../services/departmentService";
import { groupDepartments } from "../services/dashboardDepartments";

vi.mock("../services/dashboardDepartments", async (importOriginal) => {
  const actual = await importOriginal<any>();
  return { ...actual, fetchEventDepartments: mockFetchEventDepartments };
});

const authDefaults = {
  user: { id: "user-1" },
  profile: { id: "user-1", name: "Carlos" },
  departments: [],
  activeDepartment: null,
  selectDepartment: vi.fn(),
  refreshSession: vi.fn().mockResolvedValue([]),
  fetchCoordinatedDepartmentIds: vi.fn().mockResolvedValue([]),
};

function dept(id: any, name: any, slug: any, owner: any = null, ownerName: any = null) {
  return {
    id,
    name,
    slug,
    coordenador_id: owner,
    coordenador: ownerName ? { name: ownerName } : null,
  };
}

function renderDashboard(props = {}) {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Dashboard {...props} />
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  (useAuth as any).mockReturnValue(authDefaults);
  (useEvent as any).mockReturnValue({ activeEvent: null, eventoId: null, clearEvent: vi.fn() });
  (getEventoDepartmentOwner as any).mockResolvedValue(null);
  mockFetchEventDepartments.mockResolvedValue([]);
});

describe("groupDepartments", () => {
  it("separa em meus, disponíveis e em uso por outros", () => {
    const list = [
      dept("d-1", "Contas", "contas", "user-1", "Carlos"),
      dept("d-2", "Indicadores", "indicadores", "user-2", "Ana"),
      dept("d-3", "Batismo", "batismo"),
    ];
    const { mine, takenByOthers, available } = groupDepartments(list, "user-1");
    expect(mine.map((d) => d.id)).toEqual(["d-1"]);
    expect(takenByOthers.map((d) => d.id)).toEqual(["d-2"]);
    expect(available.map((d) => d.id)).toEqual(["d-3"]);
  });

  it("ignora registros nulos", () => {
    const { available } = groupDepartments([null, dept("d-3", "Batismo", "batismo")] as any, "user-1");
    expect(available).toHaveLength(1);
  });
});

describe("Dashboard", () => {
  describe("tela de escolha de departamento", () => {
    beforeEach(() => {
      (useEvent as any).mockReturnValue({ activeEvent: { id: "ev-1" }, eventoId: "ev-1", clearEvent: vi.fn() });
    });

    it("mostra as três seções conforme quem coordena", async () => {
      mockFetchEventDepartments.mockResolvedValue([
        dept("d-1", "Contas", "contas", "user-1", "Carlos"),
        dept("d-2", "Indicadores", "indicadores", "user-2", "Ana Souza"),
        dept("d-3", "Batismo", "batismo"),
      ]);

      renderDashboard();

      await waitFor(() => {
        expect(screen.getByText("Contas")).toBeDefined();
      });
      expect(screen.getByText(/Meus departamentos/)).toBeDefined();
      expect(screen.getByText(/Departamentos Disponíveis/)).toBeDefined();
      expect(screen.getByText(/Ocupados/)).toBeDefined();
      expect(screen.queryByText(/Ninguém assumiu ainda/)).toBeNull();
    });

    it("marca o departamento próprio como Coordenando", async () => {
      mockFetchEventDepartments.mockResolvedValue([dept("d-1", "Contas", "contas", "user-1", "Carlos")]);
      renderDashboard();
      await waitFor(() => {
        expect(screen.getByText("Coordenando")).toBeDefined();
      });
    });

    it("mostra o nome do coordenador no card de departamento ocupado", async () => {
      mockFetchEventDepartments.mockResolvedValue([dept("d-2", "Indicadores", "indicadores", "user-2", "Ana Souza")]);
      renderDashboard();
      await waitFor(() => {
        expect(screen.getByText("Coordenador: Ana Souza.")).toBeDefined();
      });
      expect(screen.getByText("Ocupado")).toBeDefined();
    });

    it("não permite assumir um departamento ocupado por outro (card inerte)", async () => {
      mockFetchEventDepartments.mockResolvedValue([dept("d-2", "Indicadores", "indicadores", "user-2", "Ana Souza")]);
      renderDashboard();

      await waitFor(() => {
        expect(screen.getByText("Ocupado")).toBeDefined();
      });

      const card = screen.getByRole("button", { name: "Indicadores" });
      expect((card as HTMLButtonElement).disabled).toBe(true);

      fireEvent.click(card);
      expect(screen.queryByTestId("confirm-modal")).toBeNull();
    });

    it("mostra 'Você já está coordenando este departamento.' no card próprio", async () => {
      mockFetchEventDepartments.mockResolvedValue([dept("d-1", "Contas", "contas", "user-1", "Carlos")]);
      renderDashboard();
      await waitFor(() => {
        expect(screen.getByText("Você já está coordenando este departamento.")).toBeDefined();
      });
    });

    it("reconhece o próprio departamento mesmo quando o fetch principal não traz o coordenador", async () => {
      // Simula o cenário do bug: o join/fetch de owners falhou e o card vem
      // sem coordenador — a rede de segurança (fetchCoordinatedDepartmentIds)
      // precisa marcá-lo como "Coordenando", nunca "Disponível".
      mockFetchEventDepartments.mockResolvedValue([dept("d-1", "Contas", "contas")]);
      (useAuth as any).mockReturnValue({
        ...authDefaults,
        fetchCoordinatedDepartmentIds: vi.fn().mockResolvedValue(["d-1"]),
      });

      renderDashboard();

      await waitFor(() => {
        expect(screen.getByText("Coordenando")).toBeDefined();
      });
      expect(screen.queryByText("Disponível")).toBeNull();
    });

    it("mostra card ocupado SEM nome quando o perfil do coordenador não pôde ser lido", async () => {
      mockFetchEventDepartments.mockResolvedValue([dept("d-2", "Indicadores", "indicadores", "user-2")]);
      renderDashboard();
      await waitFor(() => {
        expect(screen.getByText("Ocupado")).toBeDefined();
      });
      expect(screen.getByText("Já possui um coordenador neste evento.")).toBeDefined();
      expect((screen.getByRole("button", { name: "Indicadores" }) as HTMLButtonElement).disabled).toBe(true);
    });

    it("abre o painel direto ao clicar no próprio departamento, sem confirmação", async () => {
      mockFetchEventDepartments.mockResolvedValue([dept("d-1", "Contas", "contas", "user-1", "Carlos")]);
      renderDashboard();

      await waitFor(() => {
        expect(screen.getByText("Coordenando")).toBeDefined();
      });

      fireEvent.click(screen.getByRole("button", { name: "Contas" }));

      await waitFor(() => {
        expect(authDefaults.selectDepartment).toHaveBeenCalled();
      });
      expect(screen.queryByTestId("confirm-modal")).toBeNull();
    });

    it("pede confirmação para assumir um departamento disponível", async () => {
      mockFetchEventDepartments.mockResolvedValue([dept("d-3", "Batismo", "batismo")]);

      renderDashboard();

      await waitFor(() => {
        expect(screen.getByText("Disponível")).toBeDefined();
      });

      fireEvent.click(screen.getByRole("button", { name: "Batismo" }));

      await waitFor(() => {
        expect(screen.getByTestId("confirm-modal")).toBeDefined();
      });

      fireEvent.click(screen.getByText("Confirmar"));

      await waitFor(() => {
        expect(claimDepartmentForEvento).toHaveBeenCalledWith("d-3", "ev-1", "user-1");
      });
    });

    it("entra direto no painel quando o usuário coordena exatamente um departamento do evento", async () => {
      mockFetchEventDepartments.mockResolvedValue([
        dept("d-1", "Contas", "contas", "user-1", "Carlos"),
        dept("d-2", "Indicadores", "indicadores", "user-2", "Ana Souza"),
      ]);

      renderDashboard();

      await waitFor(() => {
        expect(authDefaults.selectDepartment).toHaveBeenCalled();
      });
      const membership = authDefaults.selectDepartment.mock.calls[0][0];
      expect(membership.department_id).toBe("d-1");
      expect(membership.role).toBe("coordenador");
    });

    it("NÃO entra automaticamente quando o usuário coordena mais de um departamento", async () => {
      mockFetchEventDepartments.mockResolvedValue([
        dept("d-1", "Contas", "contas", "user-1", "Carlos"),
        dept("d-2", "Batismo", "batismo", "user-1", "Carlos"),
      ]);

      renderDashboard();

      await waitFor(() => {
        expect(screen.getByText("Contas")).toBeDefined();
      });
      expect(authDefaults.selectDepartment).not.toHaveBeenCalled();
    });

    it("não consulta o banco enquanto não há evento ativo", async () => {
      (useEvent as any).mockReturnValue({ activeEvent: null, eventoId: null, clearEvent: vi.fn() });
      renderDashboard();

      await waitFor(() => {
        expect(screen.getByText("Novo Departamento")).toBeDefined();
      });
      expect(mockFetchEventDepartments).not.toHaveBeenCalled();
    });
  });

  describe("grade forçada (/departamentos)", () => {
    const deptAuth = {
      ...authDefaults,
      activeDepartment: {
        id: "dm-1",
        role: "coordenador",
        department: { id: "d-1", name: "Contas", slug: "contas" },
      },
    };

    beforeEach(() => {
      (useEvent as any).mockReturnValue({ activeEvent: { id: "ev-1" }, eventoId: "ev-1", clearEvent: vi.fn() });
      (useAuth as any).mockReturnValue(deptAuth);
    });

    it("mostra a grade de departamentos mesmo com departamento ativo", async () => {
      mockFetchEventDepartments.mockResolvedValue([
        dept("d-1", "Contas", "contas", "user-1", "Carlos"),
        dept("d-3", "Batismo", "batismo"),
      ]);

      renderDashboard({ forcePicker: true });

      await waitFor(() => {
        expect(screen.getByText("Meus departamentos")).toBeDefined();
      });
      expect(screen.queryByText("Painel do Coordenador")).toBeNull();
      expect(screen.getByText("Coordenando")).toBeDefined();
      expect(screen.getByText("Disponível")).toBeDefined();
    });

    it("volta para o Resumo ao clicar no próprio departamento, sem confirmação", async () => {
      mockFetchEventDepartments.mockResolvedValue([dept("d-1", "Contas", "contas", "user-1", "Carlos")]);

      renderDashboard({ forcePicker: true });

      await waitFor(() => {
        expect(screen.getByText("Coordenando")).toBeDefined();
      });

      fireEvent.click(screen.getByRole("button", { name: "Contas" }));

      expect(mockNavigate).toHaveBeenCalledWith("/");
      expect(screen.queryByTestId("confirm-modal")).toBeNull();
    });

    it("assume um disponível e vai direto para o Resumo", async () => {
      mockFetchEventDepartments.mockResolvedValue([dept("d-3", "Batismo", "batismo")]);

      renderDashboard({ forcePicker: true });

      await waitFor(() => {
        expect(screen.getByText("Disponível")).toBeDefined();
      });

      fireEvent.click(screen.getByRole("button", { name: "Batismo" }));
      await waitFor(() => {
        expect(screen.getByTestId("confirm-modal")).toBeDefined();
      });
      fireEvent.click(screen.getByText("Confirmar"));

      await waitFor(() => {
        expect(claimDepartmentForEvento).toHaveBeenCalledWith("d-3", "ev-1", "user-1");
      });
      expect(mockNavigate).toHaveBeenCalledWith("/");
    });

    it("NÃO troca o departamento ativo automaticamente na grade", async () => {
      mockFetchEventDepartments.mockResolvedValue([dept("d-1", "Contas", "contas", "user-1", "Carlos")]);

      renderDashboard({ forcePicker: true });

      await waitFor(() => {
        expect(screen.getByText("Coordenando")).toBeDefined();
      });
      expect(authDefaults.selectDepartment).not.toHaveBeenCalled();
    });
  });

  describe("painel do coordenador", () => {
    const deptAuth = {
      ...authDefaults,
      departments: [
        { id: "dm-1", role: "coordenador", department: { id: "d-1", name: "Indicadores", slug: "indicadores" } },
      ],
      activeDepartment: {
        id: "dm-1",
        role: "coordenador",
        department: { id: "d-1", name: "Indicadores", slug: "indicadores" },
      },
    };

    it("não repete o título do painel no corpo (título fica só no header)", () => {
      (useAuth as any).mockReturnValue(deptAuth);
      renderDashboard();
      expect(screen.queryByText("Painel do Coordenador")).toBeNull();
      expect(screen.queryByText("Indicadores")).toBeNull();
    });

    it("mostra os cards de voluntários e turnos", async () => {
      (useAuth as any).mockReturnValue(deptAuth);
      renderDashboard();
      await waitFor(() => {
        expect(screen.getByText("Voluntários")).toBeDefined();
      });
      expect(screen.getByText("Turnos")).toBeDefined();
    });

    it("pede as estatísticas filtradas pelos dias do tipo do evento", async () => {
      (useAuth as any).mockReturnValue(deptAuth);
      (useEvent as any).mockReturnValue({
        activeEvent: { id: "ev-1", tipo: "congresso_regional" },
        eventoId: "ev-1",
        clearEvent: vi.fn(),
      });

      renderDashboard();

      await waitFor(() => {
        expect(mockApiGet).toHaveBeenCalledWith(
          "/api/departments/d-1/volunteers/stats?tipo=congresso_regional"
        );
      });
    });

    it("mostra o convite com um único botão de copiar o link (sem WhatsApp)", () => {
      (useAuth as any).mockReturnValue(deptAuth);
      renderDashboard();
      expect(screen.getByText("Convide os voluntários")).toBeDefined();
      expect(screen.getByRole("heading", { name: "Escala" })).toBeDefined();
      expect(
        screen.getByRole("button", { name: "Copiar link de cadastro de voluntários" })
      ).toBeDefined();
      expect(document.querySelector('a[href*="wa.me"]')).toBeNull();
    });

    it("'Visualizar escala' navega para a página Escala (/programacao)", () => {
      (useAuth as any).mockReturnValue(deptAuth);
      renderDashboard();

      fireEvent.click(screen.getByRole("button", { name: "Visualizar escala" }));
      expect(mockNavigate).toHaveBeenCalledWith("/programacao");
    });

    it("não mostra os atalhos de módulo removidos", () => {
      (useAuth as any).mockReturnValue(deptAuth);
      renderDashboard();
      expect(screen.queryByText("Gestão de Escalas")).toBeNull();
      expect(screen.queryByText("Equipe e Aprovação")).toBeNull();
      expect(screen.queryByText("Módulos e gestão de equipe")).toBeNull();
    });

    it("não exibe mais o banner de revogar acesso no Resumo", async () => {
      (useAuth as any).mockReturnValue(deptAuth);
      renderDashboard();

      expect(screen.queryByText("Revogar acesso de coordenador")).toBeNull();
      expect(screen.queryByText(/Você deixará de acessar o painel de coordenação/)).toBeNull();
      expect(revokeDepartmentCoordinator).not.toHaveBeenCalled();
    });

    it("torna os KPIs acionáveis e lista as vagas em aberto", async () => {
      (useAuth as any).mockReturnValue(deptAuth);
      (useEvent as any).mockReturnValue({
        activeEvent: { id: "ev-1", tipo: "congresso_regional" },
        eventoId: "ev-1",
        clearEvent: vi.fn(),
      });
      mockApiGet.mockImplementation(async (path: string) => {
        if (path.includes("/schedule")) {
          return {
            blocks: [{ id: "b-1", day: "Sexta-feira", period: "Manhã" }],
            shifts: [
              { id: "s-1", block_id: "b-1", start_time: "08:00", end_time: "09:30", description: "Entrada", vagas: 3 },
            ],
            assignments: [{ shift_id: "s-1", volunteer_id: "v-1" }],
          };
        }
        return { volunteers: 2, shifts: 1 };
      });

      renderDashboard();

      const volunteersCard = await screen.findByRole("button", {
        name: "Ver voluntários do departamento",
      });
      fireEvent.click(volunteersCard);
      expect(mockNavigate).toHaveBeenCalledWith("/voluntarios");

      await waitFor(() => {
        expect(screen.getByText("Cobertura da escala")).toBeDefined();
        expect(screen.getByText("0/1")).toBeDefined();
        expect(screen.getByText("2 vagas")).toBeDefined();
      });

      fireEvent.click(screen.getByRole("button", { name: /Alocar voluntários em Sexta-feira/ }));
      expect(mockNavigate).toHaveBeenCalledWith("/programacao");
    });
  });
});
