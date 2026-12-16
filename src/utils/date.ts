/**
 * Conversões de data do padrão brasileiro (dd/mm/aaaa) para o ISO usado na
 * API ('YYYY-MM-DD') e vice-versa.
 */

import { capitalizeFirst } from "./text";

/** ISO 'YYYY-MM-DD' → 'dd/mm/aaaa'. Valores fora do padrão viram "". */
export function isoToBrDate(iso?: string | null): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  if (!match) return "";
  const [, ano, mes, dia] = match;
  return `${dia}/${mes}/${ano}`;
}

/** 'dd/mm/aaaa' → ISO 'YYYY-MM-DD'. Datas inexistentes (ex.: 31/02) viram "". */
export function brDateToIso(text: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!match) return "";
  const [, dia, mes, ano] = match;
  const date = new Date(Number(ano), Number(mes) - 1, Number(dia), 12);
  const exists =
    date.getFullYear() === Number(ano) &&
    date.getMonth() === Number(mes) - 1 &&
    date.getDate() === Number(dia);
  return exists ? `${ano}-${mes}-${dia}` : "";
}

/** Máscara progressiva dd/mm/aaaa (apenas dígitos, até 8). */
export function maskDateBr(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/** Deslocamento de cada dia da programação em relação à sexta-feira do evento. */
const CONGRESS_DAY_OFFSET: Record<string, number> = {
  "Sexta-feira": 0,
  "Sábado": 1,
  "Domingo": 2,
};

/** Data local do navegador → ISO 'YYYY-MM-DD' (ex.: Date → '2027-01-23'). */
export function dateToIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Nome do dia da semana em pt-BR para uma data ISO (ex.: '2027-01-23' → 'Sábado'). */
export function weekdayNameFromIso(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso + "T12:00:00");
  if (Number.isNaN(date.getTime())) return "";
  return capitalizeFirst(date.toLocaleDateString("pt-BR", { weekday: "long" }));
}

/**
 * Data (dd/mm/aaaa) de um dia da programação, calculada a partir da data do
 * evento. Congressos acontecem de sexta a domingo; o painel exibe os dias
 * nessa ordem, então sexta = data do evento (ou a sexta da semana dele) e os
 * demais avançam 1 e 2 dias. "Dia do Evento" usa a própria data do evento.
 */
export function eventDayDateLabel(day: string, dataEvento?: string | null): string {
  if (!dataEvento) return "";

  if (day === "Dia do Evento") return isoToBrDate(dataEvento);

  const offset = CONGRESS_DAY_OFFSET[day];
  if (offset === undefined) return "";

  const date = new Date(dataEvento + "T12:00:00");
  if (Number.isNaN(date.getTime())) return "";

  // Dias desde a sexta-feira da semana do evento (domingo é o 2º dia depois).
  const weekday = date.getDay(); // 0 = domingo … 6 = sábado
  const daysSinceFriday = weekday === 0 ? 2 : (weekday + 2) % 7;
  date.setDate(date.getDate() - daysSinceFriday + offset);

  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}
