import { describe, it, expect } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import DateFieldBR from "../components/DateFieldBR";
import { brDateToIso, dateToIso, eventDayDateLabel, isoToBrDate, maskDateBr, weekdayNameFromIso } from "../utils/date";

/** Wrapper controlado: o pai guarda o ISO, como no EventSelector. */
function Controlled({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return <DateFieldBR label="Data do Evento" value={value} onChange={setValue} />;
}

describe("DateFieldBR", () => {
  it("converte ISO para dd/mm/aaaa e vice-versa", () => {
    expect(isoToBrDate("2027-07-23")).toBe("23/07/2027");
    expect(isoToBrDate("")).toBe("");
    expect(isoToBrDate(null)).toBe("");
    expect(isoToBrDate("23/07/2027")).toBe("");
    expect(brDateToIso("23/07/2027")).toBe("2027-07-23");
    expect(brDateToIso("31/02/2027")).toBe("");
    expect(brDateToIso("23/07/27")).toBe("");
  });

  it("aplica a máscara progressiva", () => {
    expect(maskDateBr("23")).toBe("23");
    expect(maskDateBr("2307")).toBe("23/07");
    expect(maskDateBr("23072027")).toBe("23/07/2027");
    expect(maskDateBr("23/07/2027")).toBe("23/07/2027");
    expect(maskDateBr("23/07/2027xyz9")).toBe("23/07/2027");
  });

  it("exibe o valor em padrão BR", () => {
    render(<Controlled initial="2027-07-23" />);
    const input = screen.getByLabelText("Data do Evento") as HTMLInputElement;
    expect(input.value).toBe("23/07/2027");
  });

  it("digita mascarado e guarda o valor em ISO", () => {
    render(<Controlled />);
    const input = screen.getByLabelText("Data do Evento") as HTMLInputElement;

    fireEvent.change(input, { target: { value: "01" } });
    expect(input.value).toBe("01");
    fireEvent.change(input, { target: { value: "0112" } });
    expect(input.value).toBe("01/12");
    fireEvent.change(input, { target: { value: "01122028" } });
    expect(input.value).toBe("01/12/2028");
  });

  it("remove o valor quando a data fica incompleta", () => {
    render(<Controlled initial="2027-07-23" />);
    const input = screen.getByLabelText("Data do Evento") as HTMLInputElement;

    fireEvent.change(input, { target: { value: "2307" } });
    expect(input.value).toBe("23/07");
  });

  it("sinaliza data inexistente (31/02)", () => {
    render(<Controlled />);
    const input = screen.getByLabelText("Data do Evento");

    fireEvent.change(input, { target: { value: "31022027" } });
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toContain("Data inválida");
  });

  it("abre o calendário próprio pelo botão (funciona no mobile)", () => {
    render(<Controlled />);

    expect(screen.queryByRole("dialog", { name: "Calendário" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Abrir calendário" }));

    const dialog = screen.getByRole("dialog", { name: "Calendário" });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mês anterior" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Próximo mês" })).toBeInTheDocument();
  });

  it("seleciona um dia, grava o ISO e fecha o calendário", () => {
    render(<Controlled initial="2027-07-23" />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir calendário" }));

    const input = screen.getByLabelText("Data do Evento") as HTMLInputElement;
    const dayButton = screen.getByRole("button", { name: "25 de Julho de 2027" });
    fireEvent.click(dayButton);

    expect(input.value).toBe("25/07/2027");
    expect(screen.queryByRole("dialog", { name: "Calendário" })).toBeNull();
  });

  it("navega entre meses e fecha com Escape", () => {
    render(<Controlled initial="2027-07-23" />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir calendário" }));

    fireEvent.click(screen.getByRole("button", { name: "Próximo mês" }));
    expect(document.body).toHaveTextContent("Agosto de 2027");

    fireEvent.click(screen.getByRole("button", { name: "Mês anterior" }));
    fireEvent.click(screen.getByRole("button", { name: "Mês anterior" }));
    expect(document.body).toHaveTextContent("Junho de 2027");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Calendário" })).toBeNull();
  });
});

describe("weekdayNameFromIso", () => {
  it("devolve o dia da semana em pt-BR capitalizado", () => {
    expect(weekdayNameFromIso("2027-01-23")).toBe("Sábado");
    expect(weekdayNameFromIso("2027-01-24")).toBe("Domingo");
    expect(weekdayNameFromIso("2027-01-22")).toBe("Sexta-feira");
    expect(weekdayNameFromIso("2027-01-18")).toBe("Segunda-feira");
  });

  it("devolve vazio sem data", () => {
    expect(weekdayNameFromIso(null)).toBe("");
    expect(weekdayNameFromIso("")).toBe("");
    expect(weekdayNameFromIso("data-invalida")).toBe("");
  });
});

describe("eventDayDateLabel", () => {
  it("calcula sexta, sábado e domingo a partir da data do evento", () => {
    expect(eventDayDateLabel("Sexta-feira", "2027-07-23")).toBe("23/07/2027");
    expect(eventDayDateLabel("Sábado", "2027-07-23")).toBe("24/07/2027");
    expect(eventDayDateLabel("Domingo", "2027-07-23")).toBe("25/07/2027");
    expect(eventDayDateLabel("Dia do Evento", "2027-07-23")).toBe("23/07/2027");
  });

  it("usa a sexta-feira da semana do evento em outros dias", () => {
    // Evento no sábado 24/07/2027.
    expect(eventDayDateLabel("Sexta-feira", "2027-07-24")).toBe("23/07/2027");
    expect(eventDayDateLabel("Domingo", "2027-07-24")).toBe("25/07/2027");
    // Evento no domingo 25/07/2027.
    expect(eventDayDateLabel("Sábado", "2027-07-25")).toBe("24/07/2027");
  });

  it("devolve vazio sem data ou para dia desconhecido", () => {
    expect(eventDayDateLabel("Sexta-feira", null)).toBe("");
    expect(eventDayDateLabel("Sexta-feira", "")).toBe("");
    expect(eventDayDateLabel("Segunda-feira", "2027-07-23")).toBe("");
  });
});

describe("dateToIso", () => {
  it("converte a data local (Date) para ISO YYYY-MM-DD", () => {
    expect(dateToIso(new Date(2027, 0, 5, 15, 30))).toBe("2027-01-05");
    expect(dateToIso(new Date(2027, 11, 24, 0, 10))).toBe("2027-12-24");
    expect(dateToIso(new Date(2026, 11, 16, 23, 59))).toBe("2026-12-16");
  });
});
