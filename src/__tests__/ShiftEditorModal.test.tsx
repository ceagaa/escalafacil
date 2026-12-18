import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import ShiftEditorModal from "../components/ShiftEditorModal";

vi.mock("../services/departmentService", () => ({
  listDepartmentMembers: vi.fn(),
}));

import { listDepartmentMembers } from "../services/departmentService";

const schedule = [
  {
    id: "sex-manha",
    day: "Sexta-feira",
    period: "Manhã",
    responsible: "Eduardo",
    accent: "sexta",
    shifts: [
      { id: "sex-m-1", start: "8:00", end: "9:30", description: "", volunteerIds: [], manualNames: [] },
    ],
  },
  {
    id: "sab-manha",
    day: "Sábado",
    period: "Manhã",
    responsible: "Carlos",
    accent: "sabado",
    shifts: [],
  },
];

const volunteers = [
  { id: "v-1", name: "João", congregation: "Centro", availability: '["sexta-manha"]' },
  { id: "v-2", name: "Maria", congregation: "Norte", availability: null },
];

beforeEach(() => {
  vi.clearAllMocks();
  (listDepartmentMembers as any).mockResolvedValue([]);
});

/** Abre o seletor de horário (coluna de hora + coluna de minuto) e escolhe os dois. */
function pickTime(label: string, hour: string, minute: string) {
  fireEvent.click(screen.getByLabelText(label));
  const dialog = screen.getByRole("dialog", { name: `Seletor de horário — ${label}` });
  const hours = within(dialog).getByRole("listbox", { name: "Hora" });
  const minutes = within(dialog).getByRole("listbox", { name: "Minuto" });
  fireEvent.click(within(hours).getByRole("option", { name: hour }));
  fireEvent.click(within(minutes).getByRole("option", { name: minute }));
  // A escolha já foi aplicada; Esc fecha só o seletor (não o modal).
  fireEvent.keyDown(screen.getByLabelText(label), { key: "Escape" });
}

describe("ShiftEditorModal", () => {
  it("renders create mode with schedule fields", () => {
    render(
      <ShiftEditorModal
        shiftEditor={{ blockId: "sex-manha", shiftId: null }}
        volunteers={volunteers}
        schedule={schedule}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />
    );
    expect(screen.getByRole("heading", { name: "Criar Escala" })).toBeDefined();
    expect(screen.getByLabelText("Início")).toBeDefined();
    expect(screen.getByLabelText("Fim")).toBeDefined();
    expect(screen.getByPlaceholderText("Ex: Entrada principal, Estacionamento 1, banheiro feminino.")).toBeDefined();
    // Vagas: select com opções de 1 a 10.
    const vagas = screen.getByLabelText("Vagas") as HTMLSelectElement;
    expect(vagas.tagName).toBe("SELECT");
    expect(Array.from(vagas.options).map((option) => option.value)).toEqual([
      "1", "2", "3", "4", "5", "6", "7", "8", "9", "10",
    ]);
    // Dia + Período (criação) e Responsável
    expect(screen.getByLabelText("Dia")).toBeDefined();
    expect(screen.getByLabelText("Período")).toBeDefined();
    expect(screen.getByLabelText("Responsável")).toBeDefined();
  });

  it("limita o período a Manhã/Tarde e resolve o bloco por dia + período", async () => {
    const fullSchedule = [
      schedule[0],
      { id: "sex-tarde", day: "Sexta-feira", period: "Tarde", shifts: [] },
      schedule[1],
    ];
    const onSave = vi.fn();
    render(
      <ShiftEditorModal
        shiftEditor={{ blockId: "sex-manha", shiftId: null }}
        volunteers={[]}
        schedule={fullSchedule}
        onClose={vi.fn()}
        onSave={onSave}
      />
    );

    const dia = screen.getByLabelText("Dia") as HTMLSelectElement;
    const periodo = screen.getByLabelText("Período") as HTMLSelectElement;
    expect(Array.from(dia.options).map((option) => option.value)).toEqual([
      "Sexta-feira",
      "Sábado",
    ]);
    expect(Array.from(periodo.options).map((option) => option.value)).toEqual(["Manhã", "Tarde"]);

    // Escolhe Tarde -> bloco sex-tarde
    fireEvent.change(periodo, { target: { value: "Tarde" } });
    // Muda o dia para Sábado (sem Tarde) -> volta ao primeiro bloco do dia (Manhã)
    fireEvent.change(dia, { target: { value: "Sábado" } });
    expect((screen.getByLabelText("Período") as HTMLSelectElement).value).toBe("Manhã");

    pickTime("Início", "10", "00");
    pickTime("Fim", "11", "00");
    fireEvent.click(screen.getByRole("button", { name: "Criar Escala" }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ blockId: "sab-manha" }));
    });
  });

  it("oferece coordenador, voluntários e assistentes no Responsável", async () => {
    (listDepartmentMembers as any).mockResolvedValue([
      { id: "dm-1", role: "coordenador", profiles: { name: "Rita" } },
      { id: "dm-2", role: "assistente", profiles: { name: "Carla" } },
    ]);
    const onSave = vi.fn();
    render(
      <ShiftEditorModal
        shiftEditor={{ blockId: "sex-manha", shiftId: null }}
        volunteers={volunteers}
        schedule={schedule}
        departmentId="d-1"
        coordinatorName="Paulo"
        onClose={vi.fn()}
        onSave={onSave}
      />
    );

    const select = await waitFor(() => {
      const el = screen.getByLabelText("Responsável") as HTMLSelectElement;
      expect(Array.from(el.options).map((option) => option.value)).toContain("Carla");
      return el;
    });
    const optionValues = Array.from(select.options).map((option) => option.value);
    expect(optionValues[0]).toBe(""); // "Sem responsável"
    expect(optionValues).toEqual(expect.arrayContaining(["Paulo", "Rita", "João", "Maria", "Carla"]));

    fireEvent.change(select, { target: { value: "Carla" } });
    pickTime("Início", "8", "00");
    pickTime("Fim", "9", "30");
    fireEvent.click(screen.getByRole("button", { name: "Criar Escala" }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ responsible: "Carla" }));
    });
  });

  it("shows manual name input and hides volunteer list when checkbox is toggled", () => {
    render(
      <ShiftEditorModal
        shiftEditor={{ blockId: "sex-manha", shiftId: null }}
        volunteers={volunteers}
        schedule={schedule}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />
    );
    fireEvent.click(screen.getByText("Adicionar nome não cadastrado (Avulso)"));
    expect(screen.getByPlaceholderText("Ex: Irmão Joãozinho")).toBeDefined();
    // some a lista de voluntários (congregação some; "João" pode aparecer no select Responsável)
    expect(screen.queryByText("Centro")).toBeNull();
    expect(screen.queryByText("Norte")).toBeNull();
  });

  it("saves manual assignment with null volunteer ids", async () => {
    const onSave = vi.fn();
    render(
      <ShiftEditorModal
        shiftEditor={{ blockId: "sex-manha", shiftId: null }}
        volunteers={volunteers}
        schedule={schedule}
        onClose={vi.fn()}
        onSave={onSave}
      />
    );

    pickTime("Início", "8", "00");
    pickTime("Fim", "9", "30");
    fireEvent.click(screen.getByText("Adicionar nome não cadastrado (Avulso)"));
    fireEvent.change(screen.getByPlaceholderText("Ex: Irmão Joãozinho"), {
      target: { value: "Irmão Joãozinho" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar Escala" }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          shiftId: null,
          selectedIds: [],
          manualName: "Irmão Joãozinho",
          startTime: "8:00",
          endTime: "9:30",
        })
      );
    });
  });

  it("prefills values in edit mode", () => {
    render(
      <ShiftEditorModal
        shiftEditor={{ blockId: "sex-manha", shiftId: "sex-m-1" }}
        volunteers={volunteers}
        schedule={[
          {
            ...schedule[0],
            shifts: [
              {
                id: "sex-m-1",
                start: "8:00",
                end: "9:30",
                description: "Porta principal",
                responsible: "Maria",
                volunteerIds: ["v-1"],
                manualNames: [],
              },
            ],
          },
          schedule[1],
        ]}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />
    );
    expect(screen.getByText("Editar turno")).toBeDefined();
    expect(screen.getByLabelText("Início")).toHaveTextContent("8:00");
    expect(screen.getByLabelText("Fim")).toHaveTextContent("9:30");
    expect(screen.getByDisplayValue("Porta principal")).toBeDefined();
    expect((screen.getByLabelText("Responsável") as HTMLSelectElement).value).toBe("Maria");
    // modo edição não mostra Dia/Período
    expect(screen.queryByLabelText("Dia")).toBeNull();
    expect(screen.queryByLabelText("Período")).toBeNull();
  });

  it("seletor de horário: coluna de hora (6–18) e de minuto (de 5 em 5), sem AM/PM", () => {
    render(
      <ShiftEditorModal
        shiftEditor={{ blockId: "sex-manha", shiftId: null }}
        volunteers={[]}
        schedule={schedule}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />
    );

    fireEvent.click(screen.getByLabelText("Início"));
    const dialog = screen.getByRole("dialog", { name: "Seletor de horário — Início" });
    const hours = within(dialog).getByRole("listbox", { name: "Hora" });
    const minutes = within(dialog).getByRole("listbox", { name: "Minuto" });

    expect(within(hours).getAllByRole("option").map((option) => option.textContent)).toEqual(
      Array.from({ length: 13 }, (_, index) => String(index + 6))
    );
    expect(within(minutes).getAllByRole("option").map((option) => option.textContent)).toEqual(
      Array.from({ length: 12 }, (_, index) => String(index * 5).padStart(2, "0"))
    );

    // Sem indicação de AM/PM.
    expect(dialog.textContent).not.toMatch(/AM|PM/i);
    // Sem botão de OK: a escolha é aplicada assim que hora + minuto estão marcados.
    expect(within(dialog).queryByRole("button", { name: "OK" })).toBeNull();
    fireEvent.click(within(hours).getByRole("option", { name: "7" }));
    fireEvent.click(within(minutes).getByRole("option", { name: "40" }));
    expect(screen.getByLabelText("Início")).toHaveTextContent("7:40");
    expect(screen.getByLabelText("Início")).toHaveAttribute("aria-expanded", "true");
  });

  it("em assembleia, mostra a data do mês no dia 'Dia do Evento'", () => {
    const assembleiaSchedule = [
      { id: "evento-manha", day: "Dia do Evento", period: "Manhã", shifts: [] },
    ];
    render(
      <ShiftEditorModal
        shiftEditor={{ blockId: "evento-manha", shiftId: null }}
        volunteers={[]}
        schedule={assembleiaSchedule}
        dataEvento="2027-01-16"
        onClose={vi.fn()}
        onSave={vi.fn()}
      />
    );
    const dia = screen.getByLabelText("Dia") as HTMLSelectElement;
    expect(Array.from(dia.options).map((option) => option.textContent)).toEqual([
      "Dia do Evento · 16/01/2027",
    ]);
    // o valor enviado continua sendo o identificador do bloco
    expect(dia.value).toBe("Dia do Evento");
  });
});
