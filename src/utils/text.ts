/**
 * Utilitários de texto dos formulários.
 */

/**
 * Deixa a primeira letra maiúscula e preserva o restante do texto.
 * Usado em campos de nome, congregação, descrição e afins. Mantém acentos
 * (ex.: "é" → "É") e não altera o restante do que foi digitado.
 */
export function capitalizeFirst(value: string): string {
  if (!value) return value;
  const chars = Array.from(value);
  chars[0] = chars[0].toLocaleUpperCase("pt-BR");
  return chars.join("");
}
