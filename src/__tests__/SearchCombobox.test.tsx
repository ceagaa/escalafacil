import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SearchCombobox from "../components/SearchCombobox";

const ufOptions = [
  { value: "PB", label: "Paraíba (PB)" },
  { value: "SP", label: "São Paulo (SP)" },
  { value: "RJ", label: "Rio de Janeiro (RJ)" },
];

function renderCombobox(props: Partial<React.ComponentProps<typeof SearchCombobox>> = {}) {
  return render(
    <SearchCombobox
      label="Estado (UF)"
      options={ufOptions}
      value=""
      onChange={() => {}}
      {...props}
    />
  );
}

describe("SearchCombobox", () => {
  it("associa o label ao campo de busca", () => {
    renderCombobox();
    const input = screen.getByLabelText("Estado (UF)") as HTMLInputElement;
    expect(input.getAttribute("role")).toBe("combobox");
    expect(input.placeholder).toBe("Digite para buscar...");
  });

  it("filtra opções ignorando acentos e maiúsculas", () => {
    renderCombobox();
    const input = screen.getByLabelText("Estado (UF)");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "paraiba" } });

    expect(screen.getByText("Paraíba (PB)")).toBeDefined();
    expect(screen.queryByText("São Paulo (SP)")).toBeNull();
  });

  it("seleciona a opção e propaga o value (não o texto)", () => {
    const onChange = vi.fn();
    renderCombobox({ onChange });

    const input = screen.getByLabelText("Estado (UF)");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Rio" } });
    fireEvent.click(screen.getByText("Rio de Janeiro (RJ)"));

    expect(onChange).toHaveBeenCalledWith("RJ");
    expect((input as HTMLInputElement).value).toBe("Rio de Janeiro (RJ)");
  });

  it("exibe o label da opção para o value controlado", () => {
    renderCombobox({ value: "SP" });
    expect((screen.getByLabelText("Estado (UF)") as HTMLInputElement).value).toBe("São Paulo (SP)");
  });

  it("confirma pelo teclado (seta + Enter)", () => {
    const onChange = vi.fn();
    renderCombobox({ onChange });

    const input = screen.getByLabelText("Estado (UF)");
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onChange).toHaveBeenCalledWith("SP");
  });

  it("avisa quando o texto não corresponde a nenhuma opção", async () => {
    const onValidate = vi.fn();
    renderCombobox({ onValidate, invalidMessage: "Selecione um estado da lista." });

    const input = screen.getByLabelText("Estado (UF)");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "XPTO" } });
    fireEvent.blur(input);

    await waitFor(() => {
      expect(screen.getByText("Selecione um estado da lista.")).toBeDefined();
    });
    expect(onValidate).toHaveBeenCalledWith(false);
  });

  it("limpa o valor ao clicar no botão de limpar", () => {
    const onChange = vi.fn();
    renderCombobox({ value: "PB", onChange });

    const input = screen.getByLabelText("Estado (UF)") as HTMLInputElement;
    fireEvent.click(screen.getByRole("button", { name: "Limpar busca" }));

    expect(input.value).toBe("");
    expect(onChange).toHaveBeenCalledWith("");
  });
});
