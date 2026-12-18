import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import VolunteersView from "../components/VolunteersView";

const baseProps = {
  volunteers: [],
  volunteerForm: { id: "", name: "", congregation: "", phone: "", active: true },
  setVolunteerForm: vi.fn(),
  onSave: vi.fn(),
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onCancel: vi.fn(),
  onApprove: vi.fn(),
  onReject: vi.fn(),
  departmentName: "Indicadores",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("VolunteersView", () => {
  it("renders the volunteer form and tabs", () => {
    render(<VolunteersView {...baseProps} />);
    expect(screen.getByText("Nenhum voluntário ainda")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Novo voluntário" })).toBeNull();
    expect(screen.getByRole("button", { name: /Ativos/ })).toBeDefined();
    expect(screen.getByRole("button", { name: /Fila de aprovação/ })).toBeDefined();
  });

  it("mostra um badge com o número de voluntários pendentes", () => {
    render(
      <VolunteersView
        {...baseProps}
        volunteers={[
          { id: "v-1", name: "Ana", congregation: "", phone: "", active: false, availability: "[]" },
          { id: "v-2", name: "Bruno", congregation: "", phone: "", active: false, availability: "[]" },
        ]}
      />
    );

    const filaTab = screen.getByRole("button", { name: /Fila de aprovação/ });
    expect(within(filaTab).getByText("2")).toBeDefined();
    expect(within(filaTab).getByTitle("2 aguardando aprovação")).toBeDefined();
  });

  it("shows active volunteers in the Ativos tab", () => {
    render(
      <VolunteersView
        {...baseProps}
        volunteers={[{ id: "v-1", name: "Carlos", congregation: "Bancários", phone: "83999990000", active: true }]}
      />
    );
    expect(screen.getByText("Carlos")).toBeDefined();
    expect(screen.getAllByText("Bancários").length).toBeGreaterThan(0);
  });

  it("shows pending volunteers with availability in the Fila tab", async () => {
    render(
      <VolunteersView
        {...baseProps}
        volunteers={[
          {
            id: "v-2",
            name: "João",
            congregation: "Centro",
            phone: "83999991111",
            active: false,
            availability: '["sexta-manha","domingo-tarde"]',
          },
        ]}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /Fila de aprovação/ }));
    await waitFor(() => {
      expect(screen.getByText("João")).toBeDefined();
      expect(screen.getAllByText("Sex M").length).toBeGreaterThan(0);
      expect(screen.getAllByText("Dom T").length).toBeGreaterThan(0);
      expect(screen.getByText("Aprovar")).toBeDefined();
      expect(screen.getByText("Recusar")).toBeDefined();
    });
  });

  it("calls onApprove and shows WhatsApp shortcut after approval", async () => {
    const onApprove = vi.fn().mockResolvedValue(undefined as any);
    render(
      <VolunteersView
        {...baseProps}
        onApprove={onApprove}
        volunteers={[
          {
            id: "v-2",
            name: "João",
            congregation: "Centro",
            phone: "83999991111",
            active: false,
            availability: "[]",
          },
        ]}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /Fila de aprovação/ }));
    await waitFor(() => {
      expect(screen.getByText("Aprovar")).toBeDefined();
    });
    fireEvent.click(screen.getByText("Aprovar"));
    await waitFor(() => {
      expect(onApprove).toHaveBeenCalledWith("v-2");
      const waLink = screen.getByText("Avisar no WhatsApp").closest("a");
      expect(waLink).toBeDefined();
      expect(waLink!.href).toContain("wa.me/5583999991111");
      expect(decodeURIComponent(waLink!.href)).toContain(
        "seu cadastro no departamento Indicadores foi aprovado"
      );
    });
  });

  it("calls onReject when Recusar is clicked", async () => {
    const onReject = vi.fn();
    render(
      <VolunteersView
        {...baseProps}
        onReject={onReject}
        volunteers={[
          { id: "v-3", name: "Maria", congregation: "", phone: "", active: false, availability: "[]" },
        ]}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /Fila de aprovação/ }));
    await waitFor(() => {
      expect(screen.getByText("Recusar")).toBeDefined();
    });
    fireEvent.click(screen.getByText("Recusar"));
    expect(onReject).toHaveBeenCalledWith("v-3");
  });

  it("shows empty state when there are no pending volunteers", async () => {
    render(<VolunteersView {...baseProps} />);
    fireEvent.click(screen.getByRole("button", { name: /Fila de aprovação/ }));
    await waitFor(() => {
      expect(screen.getByText("Nenhum cadastro aguardando aprovação")).toBeDefined();
    });
  });

  it("filtra apenas pela busca (nome ou congregação), sem painel de filtros", () => {
    render(
      <VolunteersView
        {...baseProps}
        volunteers={[
          {
            id: "v-1",
            name: "Carlos",
            congregation: "Bancários",
            phone: "",
            active: true,
            availability: '["sexta-manha"]',
          },
          {
            id: "v-2",
            name: "Ana",
            congregation: "Central",
            phone: "",
            active: true,
            availability: '["sabado-tarde"]',
          },
        ]}
      />
    );

    expect(screen.getByText("Carlos")).toBeDefined();
    expect(screen.getByText("Ana")).toBeDefined();

    // Filtro de congregação (e o painel de filtros) foi removido.
    expect(screen.queryByRole("button", { name: /Filtros/ })).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Filtrar por congregação" })).toBeNull();
    expect(screen.queryByRole("combobox", { name: "Filtrar por período" })).toBeNull();

    // Busca por congregação.
    fireEvent.change(screen.getByLabelText("Buscar voluntário"), { target: { value: "Central" } });
    expect(screen.queryByText("Carlos")).toBeNull();
    expect(screen.getByText("Ana")).toBeDefined();

    // Busca por nome (ignora acento e caixa).
    fireEvent.change(screen.getByLabelText("Buscar voluntário"), { target: { value: "carlos" } });
    expect(screen.getAllByText("Carlos").length).toBeGreaterThan(0);
    expect(screen.queryByText("Ana")).toBeNull();

    fireEvent.change(screen.getByLabelText("Buscar voluntário"), { target: { value: "" } });
    expect(screen.getAllByText("Carlos").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Ana").length).toBeGreaterThan(0);
  });

  it("sugere nomes e congregações cadastrados enquanto digita", () => {
    render(
      <VolunteersView
        {...baseProps}
        volunteers={[
          { id: "v-1", name: "Carlos", congregation: "Bancários", phone: "", active: true },
          { id: "v-2", name: "Ana", congregation: "Central", phone: "", active: true },
        ]}
      />
    );

    const input = screen.getByLabelText("Buscar voluntário") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "ban" } });

    const listbox = screen.getByRole("listbox", { name: "Sugestões de busca" });
    expect(within(listbox).getByRole("option", { name: "Bancários" })).toBeInTheDocument();

    fireEvent.click(within(listbox).getByRole("option", { name: "Bancários" }));
    expect(input.value).toBe("Bancários");
    expect(screen.getByText("Carlos")).toBeDefined();
    expect(screen.queryByText("Ana")).toBeNull();
  });

  it("botão 'Novo voluntário' no topo da lista abre o modal de cadastro", () => {
    render(
      <VolunteersView
        {...baseProps}
        volunteers={[{ id: "v-1", name: "Carlos", congregation: "Bancários", phone: "", active: true }]}
      />

    );

    const botao = screen.getByRole("button", { name: "Novo voluntário" });
    expect(botao.className).toContain("ef-btn-primary");
    expect(botao.querySelector(".fi-rr-plus")).not.toBeNull();

    fireEvent.click(botao);
    expect(screen.getByPlaceholderText("Nome completo")).toBeDefined();
  });

  it("estado vazio mostra o botão 'Clique aqui para cadastrar o primeiro'", () => {
    render(<VolunteersView {...baseProps} />);

    expect(screen.getByText("Nenhum voluntário ainda")).toBeDefined();
    const botao = screen.getByRole("button", { name: "Clique aqui para cadastrar o primeiro" });
    // Estilo tracejado igual ao "Clique aqui para criar o primeiro turno" da escala.
    expect(botao.className).toContain("border-dashed");
    expect(botao.className).toContain("rounded-card");

    fireEvent.click(botao);
    expect(screen.getByPlaceholderText("Nome completo")).toBeDefined();
  });

  it("não mostra o botão do estado vazio quando já existe voluntário", () => {
    render(
      <VolunteersView
        {...baseProps}
        volunteers={[{ id: "v-1", name: "Carlos", congregation: "", phone: "", active: true }]}
      />
    );

    expect(screen.queryByRole("button", { name: "Clique aqui para cadastrar o primeiro" })).toBeNull();
    expect(screen.getByRole("button", { name: "Novo voluntário" })).toBeDefined();
    expect(screen.getByText("Carlos")).toBeDefined();
  });
});
