import { describe, it, expect } from "vitest";
import { capitalizeFirst } from "../utils/text";

describe("capitalizeFirst", () => {
  it("deixa apenas a primeira letra maiúscula", () => {
    expect(capitalizeFirst("maria silva")).toBe("Maria silva");
    expect(capitalizeFirst("MARIA")).toBe("MARIA");
    expect(capitalizeFirst("joão")).toBe("João");
  });

  it("trata acentos na primeira letra", () => {
    expect(capitalizeFirst("érika")).toBe("Érika");
    expect(capitalizeFirst("ávila")).toBe("Ávila");
  });

  it("preserva textos vazios ou que começam com espaço", () => {
    expect(capitalizeFirst("")).toBe("");
    expect(capitalizeFirst(" maria")).toBe(" maria");
  });
});
