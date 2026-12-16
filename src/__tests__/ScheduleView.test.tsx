import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import ScheduleView from "../components/ScheduleView";

const emptyBlock = {
  id: "b-manha",
  day: "Sexta-feira",
  period: "Manhã",
  responsible: null,
  accent: "sexta",
  shifts: [],
};

const filledBlock = {
  id: "b-tarde",
  day: "Sexta-feira",
  period: "Tarde",
  responsible: null,
  accent: "sexta",
  shifts: [
    {
      id: "s-1",
      start: "14:00",
      end: "16:00",
      description: "Portaria",
      responsible: "",
      volunteerIds: [],
      manualNames: [],
    },
  ],
};

function baseProps(dayCards: any[]) {
  return {
    activeDay: "Sexta-feira",
    setActiveDay: vi.fn(),
    dayCards,
    volunteers: [],
    now: new Date(2027, 7, 20, 12, 0),
    onEditShift: vi.fn(),
    onCreateShift: vi.fn(),
    onDeleteShift: vi.fn(),
    onAllocateVolunteers: vi.fn(),
    departmentName: "Batismo",
    eventType: "congresso_regional",
    dataEvento: "2027-08-20",
  };
}

function periodTabs() {
  return within(screen.getByRole("tablist", { name: "Períodos do dia" })).getAllByRole("tab");
}

describe("ScheduleView — criação de turnos", () => {
  it("não mostra mais os botões 'Criar turno' e 'Adicionar outro turno'", () => {
    render(<ScheduleView {...baseProps([emptyBlock, filledBlock])} />);
    expect(screen.queryByRole("button", { name: /Criar turno/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Adicionar outro turno/ })).toBeNull();
  });

  it("período vazio mostra o aviso clicável e a criação acontece por ele ou pelo 'Nova escala'", () => {
    const props = baseProps([emptyBlock]);
    render(<ScheduleView {...props} />);

    expect(screen.getByText(/Clique aqui para criar o primeiro turno da Manhã/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /Nova escala/ }));
    expect(props.onCreateShift).toHaveBeenCalledWith("b-manha");
  });

  it("o aviso de período vazio cria o turno ao ser clicado", () => {
    const props = baseProps([emptyBlock]);
    render(<ScheduleView {...props} />);

    fireEvent.click(screen.getByRole("button", { name: /Clique aqui para criar o primeiro turno da Manhã/ }));
    expect(props.onCreateShift).toHaveBeenCalledWith("b-manha");
  });

  it("'Nova escala' cria no primeiro período quando há vários", () => {
    const props = baseProps([emptyBlock, filledBlock]);
    render(<ScheduleView {...props} />);

    fireEvent.click(screen.getByRole("button", { name: /Nova escala/ }));
    expect(props.onCreateShift).toHaveBeenCalledWith("b-manha");
  });
});

describe("ScheduleView — abas Manhã/Tarde", () => {
  it("separa os períodos em abas e mostra só o período ativo", () => {
    render(<ScheduleView {...baseProps([emptyBlock, filledBlock])} />);

    const tabs = periodTabs();
    expect(tabs).toHaveLength(2);
    expect(tabs[0]).toHaveTextContent("Manhã");
    expect(tabs[1]).toHaveTextContent("Tarde");
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[1]).toHaveAttribute("aria-selected", "false");

    // Padrão: Manhã visível, Tarde (Portaria) oculta.
    expect(screen.getByText(/Clique aqui para criar o primeiro turno da Manhã/)).toBeDefined();
    expect(screen.queryByText("Portaria")).toBeNull();

    fireEvent.click(tabs[1]);
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Portaria")).toBeDefined();
    expect(screen.queryByText(/Clique aqui para criar o primeiro turno da Manhã/)).toBeNull();
  });

  it("troca a criação para o período visível ao mudar de aba", () => {
    const props = baseProps([emptyBlock, filledBlock]);
    render(<ScheduleView {...props} />);

    fireEvent.click(periodTabs()[1]);
    fireEvent.click(screen.getByRole("button", { name: /Nova escala/ }));
    expect(props.onCreateShift).toHaveBeenCalledWith("b-tarde");
  });

  it("não mostra as abas quando o dia tem um único período", () => {
    render(<ScheduleView {...baseProps([filledBlock])} />);
    expect(screen.queryByRole("tablist", { name: "Períodos do dia" })).toBeNull();
  });
});
