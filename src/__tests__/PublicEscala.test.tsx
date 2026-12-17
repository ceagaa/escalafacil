import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import PublicEscala from "../pages/PublicEscala";
import { dateToIso } from "../utils/date";

const mocks = vi.hoisted(() => ({
  apiGet: vi.fn(),
}));

vi.mock("../services/api", () => {
  class ApiError extends Error {
    status: number;
    code?: string;
    safe: boolean;
    constructor(message: string, status = 400, code?: string) {
      super(message);
      this.name = "ApiError";
      this.status = status;
      this.code = code;
      this.safe = status > 0 && status < 500;
    }
  }
  return {
    apiGet: mocks.apiGet,
    apiPost: vi.fn(),
    apiPatch: vi.fn(),
    apiPut: vi.fn(),
    apiDelete: vi.fn(),
    apiData: vi.fn(),
    apiRequest: vi.fn(),
    ApiError,
  };
});

const scheduleBlocks = [
  { id: "sex-manha", day: "Sexta-feira", period: "Manhã", responsible: "Eduardo", accent: "sexta", department_id: "d-1" },
  { id: "sab-manha", day: "Sábado", period: "Manhã", responsible: "Carlos", accent: "sabado", department_id: "d-1" },
];

const shifts = [
  { id: "sex-m-1", block_id: "sex-manha", start_time: "8:00", end_time: "9:30", department_id: "d-1" },
  { id: "sab-m-1", block_id: "sab-manha", start_time: "8:00", end_time: "9:30", department_id: "d-1" },
];

const shiftVolunteers = [
  { shift_id: "sex-m-1", volunteer_id: "v-1", department_id: "d-1" },
  { shift_id: "sex-m-1", volunteer_id: "v-2", department_id: "d-1" },
];

const volunteers = [
  { id: "v-1", name: "João", active: true },
  { id: "v-2", name: "Maria", active: false },
];

function renderAt(slug: string) {
  return render(
    <MemoryRouter initialEntries={[`/${slug}/escala`]}>
      <Routes>
        <Route path="/:slug/escala" element={<PublicEscala />} />
      </Routes>
    </MemoryRouter>
  );
}

/** Responde GETs: departamento por slug, evento vinculado e payload da escala. */
function configure({
  department,
  scheduleError,
  evento = null,
  blocks = scheduleBlocks,
  shiftRows = shifts,
  assignments = shiftVolunteers,
}: {
  department: any;
  scheduleError?: unknown;
  evento?: any;
  blocks?: any[];
  shiftRows?: any[];
  assignments?: any[];
}) {
  mocks.apiGet.mockImplementation(async (path: string) => {
    if (path.endsWith("/links")) return evento?.id ?? null;
    if (path.startsWith("/api/public/eventos")) return evento;
    if (path.endsWith("/schedule")) {
      if (scheduleError) throw scheduleError;
      return {
        blocks,
        shifts: shiftRows,
        assignments,
        volunteers,
      };
    }
    return department;
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("PublicEscala", () => {
  it("shows loading state initially", () => {
    configure({ department: null });
    renderAt("indicadores");
    expect(screen.getByText("Carregando escala...")).toBeDefined();
  });

  it("shows not found for invalid slug", async () => {
    configure({ department: null });
    renderAt("slug-invalido");
    await waitFor(() => {
      expect(screen.getByText("Departamento não encontrado")).toBeDefined();
    });
  });

  it("mostra todos os designados no turno, inclusive pendentes de aprovação", async () => {
    configure({ department: { id: "d-1", name: "Indicadores" } });
    renderAt("indicadores");
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 1, name: "Escala Geral · Indicadores" })
      ).toBeDefined();
      expect(screen.getByText("Sexta-feira")).toBeDefined();
      expect(screen.getByText("Sábado")).toBeDefined();
      expect(screen.getByText("João")).toBeDefined();
      expect(screen.getByText("Maria")).toBeDefined();
      expect(screen.getAllByText("Aguardando escala").length).toBeGreaterThan(0);
    });
    expect(mocks.apiGet).toHaveBeenCalledWith("/api/public/departments/indicadores");
    expect(mocks.apiGet).toHaveBeenCalledWith("/api/public/departments/d-1/schedule");
  });

  it("mostra Escala Geral > Departamento > evento e a data de cada dia", async () => {
    configure({
      department: { id: "d-1", name: "Batismo" },
      evento: {
        id: "ev-1",
        tipo: "congresso_regional",
        estado: "SP",
        cidade: "São Paulo",
        circuito: "114 / 119 / 184",
        data_evento: "2027-07-23",
      },
    });
    renderAt("batismo");

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 1, name: "Escala Geral · Batismo" })
      ).toBeDefined();
      expect(
        screen.getByText("Congresso Regional São Paulo SP (114 / 119 / 184) 2027")
      ).toBeDefined();
    });

    // Ordem do cabeçalho: Escala Geral · Batismo > evento.
    const text = document.body.textContent || "";
    expect(text.indexOf("Escala Geral")).toBeLessThan(text.indexOf("Congresso Regional"));

    // Cada dia mostra a sua data.
    expect(screen.getByText(/23\/07\/2027/)).toBeDefined();
    expect(screen.getByText(/Sexta-feira/).textContent).toContain("23/07/2027");
    expect(screen.getByText(/Sábado/).textContent).toContain("24/07/2027");
  });

  it("em assembleia, troca 'Dia do Evento' pelo dia da semana do evento", async () => {
    configure({
      department: { id: "d-1", name: "Batismo" },
      evento: {
        id: "ev-1",
        tipo: "assembleia_circuito",
        circuito: "PB-008 B",
        data_evento: "2027-01-23",
      },
      blocks: [{ id: "b-1", day: "Dia do Evento", period: "Manhã", department_id: "d-1" }],
    });

    renderAt("batismo");

    await waitFor(() => {
      expect(screen.queryByText("Dia do Evento")).toBeNull();
      expect(screen.getByText("Sábado")).toBeDefined();
      expect(screen.getByText(/23\/01\/2027/)).toBeDefined();
    });
  });

  it("ordena Manhã antes de Tarde e exibe o dia das assembleias", async () => {
    mocks.apiGet.mockImplementation(async (path: string) => {
      if (path.endsWith("/schedule")) {
        return {
          blocks: [
            { id: "b-tarde", day: "Dia do Evento", period: "Tarde", department_id: "d-1" },
            { id: "b-manha", day: "Dia do Evento", period: "Manhã", department_id: "d-1" },
          ],
          shifts: [
            { id: "s-1", block_id: "b-manha", start_time: "09:30", end_time: "11:00", department_id: "d-1" },
            { id: "s-2", block_id: "b-manha", start_time: "08:00", end_time: "09:30", department_id: "d-1" },
          ],
          assignments: [],
          volunteers: [],
        };
      }
      return { id: "d-1", name: "Batismo" };
    });

    const { container } = renderAt("batismo");

    await waitFor(() => {
      expect(screen.getByText("Dia do Evento")).toBeDefined();
    });

    const periods = Array.from(container.querySelectorAll(".ef-shift-period")).map((el) => el.textContent);
    expect(periods).toEqual(["Manhã", "Tarde"]);

    const times = Array.from(container.querySelectorAll(".ef-card p.font-semibold")).map(
      (el) => el.textContent?.replace(/\s+/g, " ").trim()
    );
    expect(times).toEqual(["08:00 – 09:30", "09:30 – 11:00"]);
  });

  it("mostra o badge AGORA no turno em andamento (dia e horário do navegador)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2027, 7, 20, 8, 30)); // sexta-feira, 20/08/2027, 08:30

    try {
      mocks.apiGet.mockImplementation(async (path: string) => {
        if (path.endsWith("/schedule")) {
          return {
            blocks: [{ id: "b-1", day: "Sexta-feira", period: "Manhã", department_id: "d-1" }],
            shifts: [
              { id: "s-now", block_id: "b-1", start_time: "08:00", end_time: "09:30", department_id: "d-1" },
              { id: "s-later", block_id: "b-1", start_time: "09:30", end_time: "11:00", department_id: "d-1" },
            ],
            assignments: [],
            volunteers: [],
          };
        }
        return { id: "d-1", name: "Batismo" };
      });

      renderAt("batismo");

      expect(await screen.findByText("AGORA")).toBeDefined();
      // Só o turno de 08:00–09:30 está acontecendo agora.
      expect(screen.getAllByText("AGORA")).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("esconde o bloco legado 'Dia do Evento' quando há dias de congresso", async () => {
    mocks.apiGet.mockImplementation(async (path: string) => {
      if (path.endsWith("/schedule")) {
        return {
          blocks: [
            { id: "b-sexta", day: "Sexta-feira", period: "Manhã", department_id: "d-1" },
            { id: "b-legado", day: "Dia do Evento", period: "Manhã", department_id: "d-1" },
          ],
          shifts: [{ id: "s-1", block_id: "b-sexta", start_time: "08:00", end_time: "09:00", department_id: "d-1" }],
          assignments: [],
          volunteers: [],
        };
      }
      return { id: "d-1", name: "Batismo" };
    });

    renderAt("batismo");

    await waitFor(() => {
      expect(screen.getByText("Sexta-feira")).toBeDefined();
    });
    expect(screen.queryByText("Dia do Evento")).toBeNull();
  });

  it("shows error message when schedule fails to load", async () => {
    configure({
      department: { id: "d-1", name: "Indicadores" },
      scheduleError: new Error("rls"),
    });
    renderAt("indicadores");
    await waitFor(() => {
      expect(
        screen.getByText("Não foi possível carregar a escala deste departamento.")
      ).toBeDefined();
    });
  });

  it("filtra os turnos pelo nome digitado na busca", async () => {
    configure({ department: { id: "d-1", name: "Indicadores" } });
    renderAt("indicadores");

    await waitFor(() => {
      expect(screen.getByText("João")).toBeDefined();
    });

    const search = screen.getByPlaceholderText("Encontre seu nome na escala...");

    // "maria" mantém o turno dela visível e esconde os turnos sem designados.
    fireEvent.change(search, { target: { value: "maria" } });
    expect(screen.getByText("Maria")).toBeDefined();
    expect(screen.queryByText("Aguardando escala")).toBeNull();

    // Nome inexistente: some da busca.
    fireEvent.change(search, { target: { value: "zzz" } });
    expect(screen.queryByText("João")).toBeNull();

    // Limpar a busca restaura os turnos.
    fireEvent.change(search, { target: { value: "" } });
    expect(screen.getByText("João")).toBeDefined();
  });

  it("marca com AGORA o turno ao vivo em assembleia ('Dia do Evento' = hoje)", async () => {
    const agora = new Date();
    const minutosAgora = agora.getHours() * 60 + agora.getMinutes();
    const fmt = (minutes: number) =>
      `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
    // Janela que cobre o minuto atual (fim exclusivo → +1 min).
    const vivoStart = fmt(Math.max(0, minutosAgora - 30));
    const vivoEnd = fmt(Math.min(24 * 60 - 1, minutosAgora + 31));
    // Outro turno no mesmo bloco, longe do horário atual.
    const foraInicio = minutosAgora < 12 * 60 ? "20:00" : "2:00";
    const foraFim = minutosAgora < 12 * 60 ? "21:00" : "3:00";

    configure({
      department: { id: "d-1", name: "Batismo" },
      evento: { id: "ev-1", tipo: "assembleia_circuito", data_evento: dateToIso(agora) },
      blocks: [
        {
          id: "ev-manha",
          day: "Dia do Evento",
          period: "Manhã",
          responsible: null,
          accent: null,
          department_id: "d-1",
        },
      ],
      shiftRows: [
        {
          id: "ev-s-1",
          block_id: "ev-manha",
          start_time: vivoStart,
          end_time: vivoEnd,
          department_id: "d-1",
        },
        {
          id: "ev-s-2",
          block_id: "ev-manha",
          start_time: foraInicio,
          end_time: foraFim,
          department_id: "d-1",
        },
      ],
      assignments: [],
    });

    renderAt("batismo");

    await waitFor(() => {
      expect(screen.getByText("AGORA")).toBeDefined();
    });
    // Só o turno em curso é marcado — o outro segue sem o aviso.
    expect(screen.getAllByText("AGORA")).toHaveLength(1);
  });

  it("congresso: sexta, sábado e domingo ganam cores distintas no título", async () => {
    configure({
      department: { id: "d-1", name: "Congresso" },
      blocks: [
        { id: "c-sex", day: "Sexta-feira", period: "Manhã", responsible: null, accent: null, department_id: "d-1" },
        { id: "c-sab", day: "Sábado", period: "Manhã", responsible: null, accent: null, department_id: "d-1" },
        { id: "c-dom", day: "Domingo", period: "Manhã", responsible: null, accent: null, department_id: "d-1" },
      ],
      shiftRows: [
        { id: "c-s-1", block_id: "c-sex", start_time: "8:00", end_time: "9:30", department_id: "d-1" },
        { id: "c-s-2", block_id: "c-sab", start_time: "8:00", end_time: "9:30", department_id: "d-1" },
        { id: "c-s-3", block_id: "c-dom", start_time: "8:00", end_time: "9:30", department_id: "d-1" },
      ],
      assignments: [],
    });

    renderAt("congresso");

    await waitFor(() => {
      expect(screen.getByText("Domingo")).toBeDefined();
    });

    const corDe = (dia: string) =>
      (screen.getByText(dia).closest("h2") as HTMLElement).style.color;

    const sexta = corDe("Sexta-feira");
    const sabado = corDe("Sábado");
    const domingo = corDe("Domingo");

    // Cada dia aponta para a sua variável de cor (o jsdom não resolve var(),
    // mas garante que os três títulos usam tokens diferentes).
    expect(sexta).toBe("var(--ef-day-sexta)");
    expect(sabado).toBe("var(--ef-day-sabado)");
    expect(domingo).toBe("var(--ef-day-domingo)");
    expect(new Set([sexta, sabado, domingo]).size).toBe(3);
  });
});
