import { describe, it, expect } from "vitest";
import {
  sanitizeSchedule,
  isValidSchedule,
  extractTimeMinutes,
  getCurrentMinutes,
  getTodayScheduleDay,
  isCurrentShift,
  findActiveShiftId,
  mapAppVolunteerToDb,
  makeId,
  createWhatsAppUrl,
  createWaMeLink,
  parseAvailability,
  getAvailabilitySlotId,
  volunteerIsAvailable,
  buildAssignmentMessage,
  buildDaySummary,
  hexToRgba,
  buildOfflineSnapshot,
  formatCurrentDate,
  initialSchedule,
  emptyVolunteer,
  getAvailabilitySlots,
  isAssembleiaType,
  sortScheduleBlocks,
  sortShifts,
  isShiftHappeningNow,
} from "../utils/helpers";

describe("isShiftHappeningNow", () => {
  const sextaAs830 = new Date(2027, 7, 20, 8, 30); // sexta-feira, 20/08/2027, 08:30

  it("retorna true no dia certo e dentro do horário", () => {
    expect(isShiftHappeningNow("Sexta-feira", { start: "08:00", end: "09:30" }, sextaAs830)).toBe(true);
  });

  it("retorna false em outro dia", () => {
    expect(isShiftHappeningNow("Sábado", { start: "08:00", end: "09:30" }, sextaAs830)).toBe(false);
  });

  it("retorna false fora do horário (fim exclusivo)", () => {
    expect(isShiftHappeningNow("Sexta-feira", { start: "09:30", end: "11:00" }, sextaAs830)).toBe(false);
    expect(isShiftHappeningNow("Sexta-feira", { start: "07:00", end: "08:00" }, sextaAs830)).toBe(false);
    expect(isShiftHappeningNow("Sexta-feira", { start: "08:30", end: "09:00" }, sextaAs830)).toBe(true);
  });

  it("ignora horários inválidos e dia ausente", () => {
    expect(isShiftHappeningNow("Sexta-feira", { start: "", end: "" }, sextaAs830)).toBe(false);
    expect(isShiftHappeningNow(null, { start: "08:00", end: "09:30" }, sextaAs830)).toBe(false);
  });

  it("assembleia: 'Dia do Evento' casa com a data do evento", () => {
    // sexta-feira, 20/08/2027 — o bloco da assembleia é "Dia do Evento".
    expect(
      isShiftHappeningNow("Dia do Evento", { start: "08:00", end: "09:30" }, sextaAs830, "2027-08-20")
    ).toBe(true);
    // Data do evento diferente de hoje → não é "agora".
    expect(
      isShiftHappeningNow("Dia do Evento", { start: "08:00", end: "09:30" }, sextaAs830, "2027-08-21")
    ).toBe(false);
    // Sem data do evento informada → nunca casa.
    expect(
      isShiftHappeningNow("Dia do Evento", { start: "08:00", end: "09:30" }, sextaAs830)
    ).toBe(false);
  });
});

describe("sortScheduleBlocks", () => {
  it("ordena por dia e por período (Manhã antes de Tarde)", () => {
    const blocks = [
      { id: "b4", day: "Sexta-feira", period: "Tarde" },
      { id: "b3", day: "Sexta-feira", period: "Manhã" },
      { id: "b1", day: "Domingo", period: "Manhã" },
      { id: "b2", day: "Sábado", period: "Tarde" },
    ];
    expect(sortScheduleBlocks(blocks).map((block) => block.id)).toEqual(["b3", "b4", "b2", "b1"]);
  });

  it("coloca dias desconhecidos no fim, preservando a ordem relativa", () => {
    const blocks = [
      { id: "x", day: "Feriado", period: "Manhã" },
      { id: "b1", day: "Dia do Evento", period: "Tarde" },
      { id: "b2", day: "Dia do Evento", period: "Manhã" },
    ];
    expect(sortScheduleBlocks(blocks).map((block) => block.id)).toEqual(["b2", "b1", "x"]);
  });
});

describe("sortShifts", () => {
  it("ordena pelo horário de início (aceita start ou start_time)", () => {
    const shifts = [
      { id: "s3", start_time: "11:00", end_time: "12:00" },
      { id: "s1", start_time: "08:00", end_time: "9:30" },
      { id: "s2", start: "9:30", end: "11:00" },
    ];
    expect(sortShifts(shifts).map((shift) => shift.id)).toEqual(["s1", "s2", "s3"]);
  });

  it("desempata pelo horário de fim", () => {
    const shifts = [
      { id: "long", start: "08:00", end: "12:00" },
      { id: "short", start: "08:00", end: "09:00" },
    ];
    expect(sortShifts(shifts).map((shift) => shift.id)).toEqual(["short", "long"]);
  });
});

describe("sanitizeSchedule", () => {
  it("returns initialSchedule for invalid input", () => {
    expect(sanitizeSchedule(null)).toEqual(initialSchedule);
    expect(sanitizeSchedule([])).toEqual(initialSchedule);
    expect(sanitizeSchedule("string")).toEqual(initialSchedule);
  });

  it("returns the schedule if valid", () => {
    const valid = initialSchedule;
    expect(sanitizeSchedule(valid)).toEqual(valid);
  });
});

describe("isValidSchedule", () => {
  it("returns false for non-array", () => {
    expect(isValidSchedule(null)).toBe(false);
    expect(isValidSchedule("test")).toBe(false);
  });

  it("returns false if less than 6 blocks", () => {
    expect(isValidSchedule([{ shifts: [{}, {}, {}, {}, {}] }])).toBe(false);
  });

  it("returns false if less than 16 total shifts", () => {
    const blocks = Array(6).fill({ shifts: [{}] });
    expect(isValidSchedule(blocks)).toBe(false);
  });

  it("returns true for a valid schedule", () => {
    expect(isValidSchedule(initialSchedule)).toBe(true);
  });
});

describe("extractTimeMinutes", () => {
  it("parses time correctly", () => {
    expect(extractTimeMinutes("8:00")).toBe(480);
    expect(extractTimeMinutes("12:50")).toBe(770);
    expect(extractTimeMinutes("9:30 Cântico 160")).toBe(570);
  });

  it("returns null for invalid input", () => {
    expect(extractTimeMinutes("")).toBe(null);
    expect(extractTimeMinutes("abc")).toBe(null);
    expect(extractTimeMinutes(null)).toBe(null);
  });
});

describe("getCurrentMinutes", () => {
  it("returns correct minutes for a given date", () => {
    const date = new Date(2024, 0, 1, 14, 30);
    expect(getCurrentMinutes(date)).toBe(870);
  });
});

describe("getTodayScheduleDay", () => {
  it("returns correct day name", () => {
    const sunday = new Date(2024, 0, 7);
    expect(getTodayScheduleDay(sunday)).toBe("Domingo");
    const saturday = new Date(2024, 0, 6);
    expect(getTodayScheduleDay(saturday)).toBe("Sábado");
  });
});

describe("isCurrentShift", () => {
  it("returns true when within shift window", () => {
    const shift = { start: "9:30", end: "11:05" };
    expect(isCurrentShift(shift, 600)).toBe(true);
  });

  it("returns false when outside shift window", () => {
    const shift = { start: "9:30", end: "11:05" };
    expect(isCurrentShift(shift, 500)).toBe(false);
    expect(isCurrentShift(shift, 700)).toBe(false);
  });
});

describe("findActiveShiftId", () => {
  // sexta-feira, 20/08/2027, 10:00.
  const sextaAs1000 = new Date(2027, 7, 20, 10, 0);

  it("returns null if schedule day does not match today", () => {
    const blocks = initialSchedule.slice(0, 2);
    // Domingo, 22/08/2027.
    expect(findActiveShiftId(blocks, "Sexta-feira", new Date(2027, 7, 22, 10, 0))).toBe(null);
  });

  it("returns the active shift id when within range", () => {
    const blocks = initialSchedule.slice(0, 2);
    const active = findActiveShiftId(blocks, "Sexta-feira", sextaAs1000);
    expect(active).toBe("sex-m-2");
  });

  it("assembleia: encontra o turno ativo no 'Dia do Evento' (data do evento)", () => {
    const blocks = initialSchedule.slice(0, 2);
    expect(findActiveShiftId(blocks, "Dia do Evento", sextaAs1000, "2027-08-20")).toBe("sex-m-2");
    expect(findActiveShiftId(blocks, "Dia do Evento", sextaAs1000, "2027-08-21")).toBe(null);
    expect(findActiveShiftId(blocks, "Dia do Evento", sextaAs1000)).toBe(null);
  });
});

describe("mapAppVolunteerToDb", () => {
  it("maps volunteer fields correctly", () => {
    const vol = { id: "1", name: "Carlos", congregation: "Bancários", phone: "119999", active: true };
    const db = mapAppVolunteerToDb(vol);
    expect(db).toEqual({ name: "Carlos", congregation: "Bancários", phone: "119999", active: true });
  });

  it("defaults active to true when undefined", () => {
    const db = mapAppVolunteerToDb({ name: "Test" } as any);
    expect(db.active).toBe(true);
  });
});

describe("makeId", () => {
  it("generates id with prefix", () => {
    const id = makeId("test");
    expect(id.startsWith("test-")).toBe(true);
    expect(id.length).toBeGreaterThan(10);
  });
});

describe("createWhatsAppUrl", () => {
  it("creates URL with country code", () => {
    const url = createWhatsAppUrl("83999999999");
    expect(url).toBe("https://api.whatsapp.com/send?phone=5583999999999");
  });

  it("preserves existing country code", () => {
    const url = createWhatsAppUrl("55839999999");
    expect(url).toBe("https://api.whatsapp.com/send?phone=55839999999");
  });

  it("returns empty string for no phone", () => {
    expect(createWhatsAppUrl("")).toBe("");
    expect(createWhatsAppUrl(null)).toBe("");
  });
});

describe("createWaMeLink", () => {
  it("creates wa.me link with encoded text", () => {
    const url = createWaMeLink("83999999999", "Olá João, seu cadastro foi aprovado!");
    expect(url.startsWith("https://wa.me/5583999999999?text=")).toBe(true);
    expect(url).toContain(encodeURIComponent("Olá João, seu cadastro foi aprovado!"));
  });

  it("creates link without text", () => {
    expect(createWaMeLink("83999999999")).toBe("https://wa.me/5583999999999");
  });

  it("returns empty for no phone", () => {
    expect(createWaMeLink("", "oi")).toBe("");
  });
});

describe("parseAvailability", () => {
  it("parses JSON string availability", () => {
    expect(parseAvailability('["sexta-manha","sabado-tarde"]')).toEqual(["sexta-manha", "sabado-tarde"]);
  });

  it("returns array as-is", () => {
    expect(parseAvailability(["domingo-manha"])).toEqual(["domingo-manha"]);
  });

  it("handles invalid JSON gracefully", () => {
    expect(parseAvailability("not-json")).toEqual([]);
    expect(parseAvailability(null)).toEqual([]);
    expect(parseAvailability(undefined)).toEqual([]);
  });
});

describe("getAvailabilitySlotId", () => {
  it("maps day and period to slot id", () => {
    expect(getAvailabilitySlotId("Sexta-feira", "Manhã")).toBe("sexta-manha");
    expect(getAvailabilitySlotId("Sábado", "Tarde")).toBe("sabado-tarde");
    expect(getAvailabilitySlotId("Domingo", "Manhã")).toBe("domingo-manha");
  });

  it("returns empty for unknown day", () => {
    expect(getAvailabilitySlotId("Quinta-feira", "Manhã")).toBe("");
  });
});

describe("volunteerIsAvailable", () => {
  it("returns true when volunteer has matching slot", () => {
    const volunteer = { availability: '["sexta-manha"]' };
    expect(volunteerIsAvailable(volunteer, "Sexta-feira", "Manhã")).toBe(true);
    expect(volunteerIsAvailable(volunteer, "Sexta-feira", "Tarde")).toBe(false);
  });

  it("returns false for missing availability", () => {
    expect(volunteerIsAvailable({}, "Sexta-feira", "Manhã")).toBe(false);
  });
});

describe("buildAssignmentMessage", () => {
  it("builds assignment message with department", () => {
    const message = buildAssignmentMessage(
      { name: "Carlos" },
      { day: "Sexta-feira", period: "Manhã", start: "8:00", end: "9:30" },
      "Indicadores"
    );
    expect(message).toContain("Olá Carlos");
    expect(message).toContain("Sexta-feira - Manhã");
    expect(message).toContain("8:00 até 9:30");
    expect(message).toContain("Local: Indicadores");
  });

  it("omits local when no department", () => {
    const message = buildAssignmentMessage(
      { name: "Carlos" },
      { day: "Sexta-feira", period: "Manhã", start: "8:00", end: "9:30" }
    );
    expect(message).not.toContain("Local:");
  });
});

describe("buildDaySummary", () => {
  it("formats the schedule for a day with volunteer names", () => {
    const schedule = [
      {
        id: "sex-manha",
        day: "Sexta-feira",
        period: "Manhã",
        responsible: "Eduardo",
        shifts: [
          { id: "sex-m-1", start: "8:00", end: "9:30", volunteerIds: ["v-1"] },
          { id: "sex-m-2", start: "9:30", end: "11:05", volunteerIds: [] },
        ],
      },
      { id: "sab-manha", day: "Sábado", period: "Manhã", shifts: [] },
    ];
    const volunteers = [{ id: "v-1", name: "Carlos" }];
    const summary = buildDaySummary(schedule, "Sexta-feira", volunteers, "Indicadores");
    expect(summary).toContain("*Escala Sexta-feira* — Indicadores");
    expect(summary).toContain("*Sexta-feira · Manhã* (Resp.: Eduardo)");
    expect(summary).toContain("• 8:00 às 9:30: Carlos");
    expect(summary).toContain("• 9:30 às 11:05: Aguardando escala");
    expect(summary).not.toContain("Sábado");
  });

  it("includes manual names with (Avulso) marker", () => {
    const schedule = [
      {
        id: "sex-manha",
        day: "Sexta-feira",
        period: "Manhã",
        responsible: "",
        shifts: [
          {
            id: "sex-m-1",
            start: "8:00",
            end: "9:30",
            volunteerIds: ["v-1"],
            manualNames: ["Irmão Joãozinho"],
          },
        ],
      },
    ];
    const volunteers = [{ id: "v-1", name: "Carlos" }];
    const summary = buildDaySummary(schedule, "Sexta-feira", volunteers);
    expect(summary).toContain("• 8:00 às 9:30: Carlos, Irmão Joãozinho (Avulso)");
  });
});

describe("hexToRgba", () => {
  it("converts hex to rgba", () => {
    expect(hexToRgba("#000000", 0.5)).toBe("rgba(0, 0, 0, 0.5)");
  });

  it("returns fallback for invalid hex", () => {
    expect(hexToRgba("invalid", 0.5)).toContain("rgba");
  });
});

describe("buildOfflineSnapshot", () => {
  it("creates snapshot with timestamp", () => {
    const snap = buildOfflineSnapshot([], []);
    expect(snap).toHaveProperty("savedAt");
    expect(Array.isArray(snap.schedule)).toBe(true);
  });
});

describe("formatCurrentDate", () => {
  it("returns a string in pt-BR format", () => {
    const result = formatCurrentDate(new Date(2024, 0, 1));
    expect(result).toContain("2024");
  });
});

describe("emptyVolunteer", () => {
  it("returns empty volunteer object", () => {
    const v = emptyVolunteer();
    expect(v.name).toBe("");
    expect(v.active).toBe(true);
  });
});

describe("getAvailabilitySlots", () => {
  it("returns 2 simple slots for assembleia_circuito", () => {
    const slots = getAvailabilitySlots("assembleia_circuito");
    expect(slots).toEqual([
      { id: "manha", label: "Manhã" },
      { id: "tarde", label: "Tarde" },
    ]);
  });

  it("returns 2 simple slots for assembleia_representante", () => {
    const slots = getAvailabilitySlots("assembleia_representante");
    expect(slots).toHaveLength(2);
    expect(slots[0].id).toBe("manha");
  });

  it("returns 6 day-grouped slots for congresso_regional", () => {
    const slots = getAvailabilitySlots("congresso_regional");
    expect(slots).toHaveLength(6);
    expect(slots[0]).toEqual({ id: "sexta-manha", day: "Sexta-feira", period: "Manhã" });
    expect(slots[5]).toEqual({ id: "domingo-tarde", day: "Domingo", period: "Tarde" });
  });

  it("returns 6 slots for unknown tipo (default)", () => {
    const slots = getAvailabilitySlots(null);
    expect(slots).toHaveLength(6);
  });
});

describe("isAssembleiaType", () => {
  it("returns true for assembleia_circuito", () => {
    expect(isAssembleiaType("assembleia_circuito")).toBe(true);
  });

  it("returns true for assembleia_representante", () => {
    expect(isAssembleiaType("assembleia_representante")).toBe(true);
  });

  it("returns false for congresso_regional", () => {
    expect(isAssembleiaType("congresso_regional")).toBe(false);
  });

  it("returns false for null", () => {
    expect(isAssembleiaType(null)).toBe(false);
  });
});
