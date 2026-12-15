import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Aparencia from "../pages/Aparencia";
import { ThemeProvider } from "../context/ThemeContext";

function renderAparencia() {
  return render(
    <MemoryRouter>
      <ThemeProvider>
        <Aparencia />
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe("Aparencia", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("apresenta o radiogroup com as três opções de tema", () => {
    renderAparencia();

    expect(screen.getByRole("radiogroup", { name: "Tema do aplicativo" })).toBeDefined();
    expect(
      screen.getByText("Escolha como o EscalaFácil se adapta à iluminação do seu dispositivo.")
    ).toBeDefined();

    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(3);
    expect(screen.getByRole("radio", { name: /Automático/ }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: /Claro/ }).getAttribute("aria-checked")).toBe("false");
    expect(screen.getByRole("radio", { name: /Escuro/ }).getAttribute("aria-checked")).toBe("false");
  });

  it("seleciona o tema clicado e persiste a preferência", () => {
    renderAparencia();

    fireEvent.click(screen.getByRole("radio", { name: /Claro/ }));

    expect(screen.getByRole("radio", { name: /Claro/ }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: /Automático/ }).getAttribute("aria-checked")).toBe("false");
    expect(window.localStorage.getItem("escalafacil_theme")).toBe("light");
  });

  it("restaura a preferência salva anteriormente", () => {
    window.localStorage.setItem("escalafacil_theme", "dark");
    renderAparencia();

    expect(screen.getByRole("radio", { name: /Escuro/ }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: /Automático/ }).getAttribute("aria-checked")).toBe("false");
  });
});
