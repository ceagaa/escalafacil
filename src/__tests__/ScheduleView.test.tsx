import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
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

describe("ScheduleView — criação de turnos", () => {
  it("não mostra mais o botão global 'Criar Turno'", () => {
    render(<ScheduleView {...baseProps([emptyBlock, filledBlock])} />);
    expect(screen.queryByRole("button", { name: /^Criar Turno$/ })).toBeNull();
  });

  it("período vazio mostra o card 'Criar turno' e cria naquele bloco", () => {
    const props = baseProps([emptyBlock]);
    render(<ScheduleView {...props} />);

    expect(screen.getByText("Sexta-feira · Manhã ainda sem turnos")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /Criar turno/ }));
    expect(props.onCreateShift).toHaveBeenCalledWith("b-manha");
  });

  it("período com turnos mostra 'Adicionar outro turno' abaixo deles", () => {
    const props = baseProps([filledBlock]);
    render(<ScheduleView {...props} />);

    const addButton = screen.getByRole("button", { name: /Adicionar outro turno/ });
    expect(addButton).toBeDefined();
    fireEvent.click(addButton);
    expect(props.onCreateShift).toHaveBeenCalledWith("b-tarde");
  });
});
