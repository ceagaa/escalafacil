import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Modal } from "../components/UI";

describe("Modal", () => {
  it("renderiza o backdrop como filho direto do <body>", () => {
    // O portal evita que o `backdrop-filter` do header vire o contexto de
    // posicionamento do `fixed` — sem ele o modal centralizava dentro do
    // header (quebrado no mobile).
    render(
      <Modal title="Meu perfil" onClose={vi.fn()}>
        <p>Conteúdo</p>
      </Modal>
    );

    const dialog = screen.getByRole("dialog", { name: "Meu perfil" });
    expect(dialog.closest(".ef-backdrop")?.parentElement).toBe(document.body);
  });

  it("fecha com Escape", () => {
    const onClose = vi.fn();
    render(
      <Modal title="Sobre o aplicativo" onClose={onClose}>
        <p>Conteúdo</p>
      </Modal>
    );

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
