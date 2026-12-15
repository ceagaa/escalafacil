import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import PoliticaPrivacidade from "../pages/PoliticaPrivacidade";

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/politica-de-privacidade"]}>
      <Routes>
        <Route path="/politica-de-privacidade" element={<PoliticaPrivacidade />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("PoliticaPrivacidade", () => {
  it("abre como página dedicada, com hierarquia e seções da política", () => {
    renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Política de Privacidade e LGPD" })
    ).toBeDefined();
    expect(screen.getByRole("heading", { name: "1. Coleta de dados" })).toBeDefined();
    expect(screen.getByRole("heading", { name: "5. Seus direitos (LGPD)" })).toBeDefined();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("oferece voltar e um atalho para o início", () => {
    renderPage();

    expect(screen.getByRole("button", { name: /Voltar/ })).toBeDefined();
    const homeLink = screen.getByRole("link", { name: "Ir para o início" });
    expect(homeLink.getAttribute("href")).toBe("/");
  });
});
