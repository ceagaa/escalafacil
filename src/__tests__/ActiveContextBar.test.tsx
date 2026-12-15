import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  useEvent: vi.fn(),
  selectDepartment: vi.fn(),
  clearEvent: vi.fn(),
}));

vi.mock("../context/AuthContext", () => ({ useAuth: mocks.useAuth }));
vi.mock("../context/EventContext", () => ({ useEvent: mocks.useEvent }));

import ActiveContextBar from "../components/ActiveContextBar";

function renderBar() {
  return render(
    <MemoryRouter>
      <ActiveContextBar />
    </MemoryRouter>
  );
}

/** Abre o popover de contexto e devolve o diálogo montado. */
function openContext() {
  fireEvent.click(screen.getByRole("button", { name: "Abrir contexto do evento" }));
  return within(screen.getByRole("dialog", { name: "Contexto do evento" }));
}

const event = {
  id: "ev-1",
  tipo: "congresso_regional",
  estado: "SP",
  cidade: "São Paulo",
  circuito: "114 / 119 / 184",
  data_evento: "2027-07-23",
};

const currentDepartment = {
  id: "dm-1",
  role: "coordenador",
  department: { id: "d-1", name: "Batismo", slug: "batismo" },
};

const otherDepartment = {
  id: "dm-2",
  role: "assistente",
  department: { id: "d-2", name: "Indicadores", slug: "indicadores" },
};

function mockAuth(departments: unknown[]) {
  mocks.useAuth.mockReturnValue({
    activeDepartment: currentDepartment,
    departments,
    selectDepartment: mocks.selectDepartment,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth([currentDepartment, otherDepartment]);
  mocks.useEvent.mockReturnValue({
    activeEvent: event,
    clearEvent: mocks.clearEvent,
  });
});

describe("ActiveContextBar", () => {
  it("deixa o evento ativo e o departamento em uso explícitos na linha compacta", () => {
    renderBar();

    const trigger = screen.getByRole("button", { name: "Abrir contexto do evento" });
    expect(trigger).toHaveTextContent(
      "Congresso Regional São Paulo SP (114 / 119 / 184) 2027"
    );
    expect(trigger).toHaveTextContent("Batismo");
  });

  it("mostra data, evento e departamento ao abrir o popover", () => {
    renderBar();

    const dialog = openContext();

    expect(
      dialog.getByText("Congresso Regional São Paulo SP (114 / 119 / 184) 2027")
    ).toBeDefined();
    expect(dialog.getByText("23/07/2027")).toBeDefined();
    expect(dialog.getByText("Batismo")).toBeDefined();
    expect(dialog.getByText("Evento")).toBeDefined();
    expect(dialog.getByText("Departamento")).toBeDefined();
  });

  it("permite trocar de departamento quando há mais de um no evento", () => {
    renderBar();

    const dialog = openContext();
    fireEvent.click(dialog.getByRole("button", { name: "Trocar departamento" }));
    fireEvent.click(screen.getByRole("button", { name: /Indicadores/ }));

    expect(mocks.selectDepartment).toHaveBeenCalledWith(otherDepartment);
  });

  it("não mostra a troca de departamento quando há apenas um", () => {
    mockAuth([currentDepartment]);
    renderBar();

    const dialog = openContext();
    expect(dialog.queryByRole("button", { name: "Trocar departamento" })).toBeNull();
  });

  it("usa um ícone de troca e limpa o evento ao trocar", () => {
    renderBar();

    const dialog = openContext();
    const swapButton = dialog.getByRole("button", { name: "Trocar evento" });
    expect(swapButton.querySelector(".fi-rr-exchange")).not.toBeNull();
    fireEvent.click(swapButton);

    expect(mocks.clearEvent).toHaveBeenCalled();
    expect(mocks.selectDepartment).toHaveBeenCalledWith(null);
  });
});
