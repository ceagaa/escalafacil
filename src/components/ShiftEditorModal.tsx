import { useState, useCallback, useEffect, useMemo } from "react";
import { Modal, Button, ModalFooter } from "./UI";
import TimeSelect from "./TimeSelect";
import { getAvailabilitySlotId, parseAvailability } from "../utils/helpers";
import { eventDayDateLabel } from "../utils/date";
import { capitalizeFirst } from "../utils/text";
import { useBeforeUnload } from "../hooks/useBeforeUnload";
import { useKeyboardShortcut } from "../hooks/useKeyboardShortcut";
import { useModalDismiss } from "../hooks/useModalDismiss";
import { listDepartmentMembers } from "../services/departmentService";
import type {
  DepartmentMemberRow,
  ScheduleBlock,
  ShiftEditorPayload,
  ShiftEditorState,
  Volunteer,
} from "../types";

interface ShiftEditorModalProps {
  shiftEditor: ShiftEditorState;
  volunteers: Volunteer[];
  schedule: ScheduleBlock[];
  departmentId?: string | null;
  coordinatorName?: string | null;
  dataEvento?: string | null;
  onClose: () => void;
  onSave: (payload: ShiftEditorPayload) => void;
}

/** '9:30' → { hour: '9', minute: '30' }; valor vazio/inválido → ambas ''. */
function splitTime(value: string): { hour: string; minute: string } {
  const match = /^(\d{1,2}):(\d{1,2})$/.exec((value || "").trim());
  if (!match) return { hour: "", minute: "" };
  return {
    hour: String(Number(match[1])),
    minute: String(Number(match[2])).padStart(2, "0"),
  };
}

/** Normaliza um horário salvo para o formato da grade ('08:00' → '8:00'). */
function joinTime(value: string): string {
  const { hour, minute } = splitTime(value);
  return hour && minute ? `${hour}:${minute}` : value;
}

type ResponsibleKind = "coordenador" | "voluntario" | "assistente";
interface ResponsibleOption {
  name: string;
  kind: ResponsibleKind;
}

/** Vagas oferecem select de 1 a 10 (substitui o campo numérico livre). */
const VAGAS_OPTIONS = Array.from({ length: 10 }, (_, index) => index + 1);

export default function ShiftEditorModal({
  shiftEditor,
  volunteers,
  schedule,
  departmentId,
  coordinatorName,
  dataEvento,
  onClose,
  onSave,
}: ShiftEditorModalProps) {
  const isEdit = Boolean(shiftEditor?.shiftId);
  const currentShift = isEdit && shiftEditor.shiftId
    ? schedule.flatMap((block) => block.shifts).find((shift) => shift.id === shiftEditor.shiftId)
    : null;

  const [blockId, setBlockId] = useState(shiftEditor?.blockId || schedule[0]?.id || "");
  const [startTime, setStartTime] = useState(joinTime(currentShift?.start || ""));
  const [endTime, setEndTime] = useState(joinTime(currentShift?.end || ""));
  const [description, setDescription] = useState(currentShift?.description || "");
  // Vagas: 1 por padrão na criação; na edição, o valor já salvo (0 = sem vagas).
  const initialVagas = currentShift ? currentShift.vagas || 0 : 1;
  const [vagas, setVagas] = useState<number | string>(initialVagas);
  const [responsible, setResponsible] = useState(currentShift?.responsible || "");
  const [selectedIds, setSelectedIds] = useState<string[]>(currentShift?.volunteerIds || []);
  const [manualMode, setManualMode] = useState(false);
  const [manualName, setManualName] = useState(currentShift?.manualNames?.[0] || "");

  const hasChanges =
    startTime !== joinTime(currentShift?.start || "") ||
    endTime !== joinTime(currentShift?.end || "") ||
    description !== (currentShift?.description || "") ||
    Number(vagas || 0) !== initialVagas ||
    responsible !== (currentShift?.responsible || "") ||
    JSON.stringify(selectedIds) !== JSON.stringify(currentShift?.volunteerIds || []) ||
    manualName !== (currentShift?.manualNames?.[0] || "");
  useBeforeUnload(hasChanges);

  const currentBlock =
    schedule.find((block) => block.id === blockId) || schedule[0] || null;
  const slotId = getAvailabilitySlotId(currentBlock?.day, currentBlock?.period);

  // Dias disponíveis (ordem de exibição já vem do schedule) e períodos do dia
  // selecionado — na prática sempre "Manhã" e "Tarde".
  const days = useMemo(() => {
    const seen: string[] = [];
    for (const block of schedule) {
      if (!seen.includes(block.day)) seen.push(block.day);
    }
    return seen;
  }, [schedule]);

  const periodsOfDay = useMemo(() => {
    const seen: string[] = [];
    for (const block of schedule) {
      if (block.day === currentBlock?.day && !seen.includes(block.period)) seen.push(block.period);
    }
    return seen;
  }, [schedule, currentBlock?.day]);

  /** Rótulo do dia no select — "Dia do Evento" ganha a data do mês (assembleia). */
  function dayLabel(day: string): string {
    if (day !== "Dia do Evento") return day;
    const dateLabel = eventDayDateLabel(day, dataEvento);
    return dateLabel ? `Dia do Evento · ${dateLabel}` : day;
  }

  function selectBlockByDayPeriod(day: string, period: string) {
    const match =
      schedule.find((block) => block.day === day && block.period === period) ||
      schedule.find((block) => block.day === day);
    if (match) setBlockId(match.id);
  }

  // Membros do departamento (coordenador/assistente) para o campo Responsável.
  const [members, setMembers] = useState<DepartmentMemberRow[]>([]);
  useEffect(() => {
    if (!departmentId) return;
    let active = true;
    listDepartmentMembers(departmentId)
      .then((rows) => {
        if (active) setMembers(rows);
      })
      .catch(() => {
        // silencioso: ainda dá para escolher coordenador (prop) e voluntários
      });
    return () => {
      active = false;
    };
  }, [departmentId]);

  const responsibleOptions = useMemo<ResponsibleOption[]>(() => {
    const options: ResponsibleOption[] = [];
    const seen = new Set<string>();
    const add = (kind: ResponsibleKind, name?: string | null) => {
      const clean = (name || "").trim();
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      options.push({ name: clean, kind });
    };
    add("coordenador", coordinatorName);
    members
      .filter((member) => member.role === "coordenador")
      .forEach((member) => add("coordenador", member.profiles?.name));
    volunteers.forEach((volunteer) => add("voluntario", volunteer.name));
    members
      .filter((member) => member.role === "assistente")
      .forEach((member) => add("assistente", member.profiles?.name));
    return options;
  }, [coordinatorName, members, volunteers]);

  const coordinatorOptions = responsibleOptions.filter((option) => option.kind === "coordenador");
  const volunteerOptions = responsibleOptions.filter((option) => option.kind === "voluntario");
  const assistantOptions = responsibleOptions.filter((option) => option.kind === "assistente");
  const responsibleKnown = responsibleOptions.some((option) => option.name === responsible);

  // Memoizado: `parseAvailability` faz JSON.parse — rodava a cada render e,
  // no sort, 2× por comparação.
  const sortedVolunteers = useMemo(() => {
    if (!slotId) return [...volunteers];
    return [...volunteers].sort((a, b) => {
      const aAvailable = parseAvailability(a.availability).includes(slotId) ? 1 : 0;
      const bAvailable = parseAvailability(b.availability).includes(slotId) ? 1 : 0;
      return bAvailable - aAvailable;
    });
  }, [volunteers, slotId]);

  const conflictingVolunteers = useMemo(() => {
    if (manualMode || !currentBlock || !currentShift) return [] as Volunteer[];
    const conflictingIds = new Set(
      schedule
        .filter((block) => block.day === currentBlock.day)
        .flatMap((block) => block.shifts)
        .filter((shift) => shift.id !== currentShift.id && shift.start === currentShift.start)
        .flatMap((shift) => shift.volunteerIds)
        .map(String)
    );
    return volunteers.filter(
      (volunteer) => selectedIds.includes(volunteer.id) && conflictingIds.has(String(volunteer.id))
    );
  }, [manualMode, currentBlock, currentShift, schedule, volunteers, selectedIds]);

  function toggleVolunteer(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  }

  const canSave = Boolean(startTime.trim() && endTime.trim());

  // Saída padrão: anima (120ms) e só então salva/fecha.
  const { closing, dismiss } = useModalDismiss();
  const requestClose = useCallback(() => {
    void dismiss(onClose);
  }, [dismiss, onClose]);

  const handleSave = useCallback(() => {
    if (!canSave) return;
    void dismiss(() => {
      onSave({
        blockId: currentBlock?.id || blockId,
        shiftId: isEdit ? shiftEditor.shiftId ?? null : null,
        startTime: startTime.trim(),
        endTime: endTime.trim(),
        description: description.trim(),
        vagas: Math.max(0, Number(vagas) || 0),
        responsible: responsible.trim(),
        selectedIds: manualMode ? [] : selectedIds,
        manualName: manualMode ? manualName.trim() : "",
      });
    });
  }, [dismiss, canSave, onSave, currentBlock, blockId, isEdit, shiftEditor, startTime, endTime, description, vagas, responsible, manualMode, selectedIds, manualName]);

  useKeyboardShortcut("s", handleSave, { ctrl: true });

  const selectClass = "ef-select";

  const vagasNumber = Number(vagas) || 0;
  // Valor salvo fora de 1–10 (ex.: turno sem vagas definidas) entra como opção
  // extra para o select refletir o que está realmente gravado.
  const vagasSelectOptions =
    vagasNumber > 0 && !VAGAS_OPTIONS.includes(vagasNumber)
      ? [vagasNumber, ...VAGAS_OPTIONS]
      : VAGAS_OPTIONS;

  return (
    <Modal title={isEdit ? "Editar turno" : "Criar Escala"} onClose={requestClose} closing={closing}>
      <div className="space-y-4">
        {!isEdit && (
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="ef-label">Dia</span>
              <select
                value={currentBlock?.day || ""}
                onChange={(event) => selectBlockByDayPeriod(event.target.value, currentBlock?.period || "")}
                className={selectClass}
              >
                {days.map((day) => (
                  <option key={day} value={day}>
                    {dayLabel(day)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="ef-label">Período</span>
              <select
                value={currentBlock?.period || ""}
                onChange={(event) => selectBlockByDayPeriod(currentBlock?.day || "", event.target.value)}
                className={selectClass}
              >
                {periodsOfDay.map((period) => (
                  <option key={period} value={period}>
                    {period}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="block">
            <span className="ef-label">Início</span>
            <TimeSelect value={startTime} onChange={setStartTime} label="Início" />
          </div>
          <div className="block">
            <span className="ef-label">Fim</span>
            <TimeSelect value={endTime} onChange={setEndTime} label="Fim" />
          </div>
        </div>

        <label className="block">
          <span className="ef-label">Descrição / Local</span>
          <input
            value={description}
            onChange={(event) => setDescription(capitalizeFirst(event.target.value))}
            placeholder="Ex: Entrada principal, Estacionamento 1, banheiro feminino."
            className="ef-input"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="ef-label">Vagas</span>
            <select
              value={String(vagasNumber)}
              onChange={(event) => setVagas(Number(event.target.value))}
              className={selectClass}
            >
              {vagasNumber === 0 && <option value="0">Sem vagas definidas</option>}
              {vagasSelectOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="ef-label">Responsável</span>
            <select
              value={responsible}
              onChange={(event) => setResponsible(event.target.value)}
              className={selectClass}
            >
              <option value="">Sem responsável</option>
              {coordinatorOptions.length > 0 && (
                <optgroup label="Coordenador">
                  {coordinatorOptions.map((option) => (
                    <option key={option.name} value={option.name}>
                      {option.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {volunteerOptions.length > 0 && (
                <optgroup label="Voluntários">
                  {volunteerOptions.map((option) => (
                    <option key={option.name} value={option.name}>
                      {option.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {assistantOptions.length > 0 && (
                <optgroup label="Assistentes">
                  {assistantOptions.map((option) => (
                    <option key={option.name} value={option.name}>
                      {option.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {responsible && !responsibleKnown && (
                <option value={responsible}>{responsible}</option>
              )}
            </select>
          </label>
        </div>

        {!manualMode ? (
          <div>
            <p className="ef-label">Voluntários</p>
            <div className="mt-2 max-h-56 space-y-2 overflow-auto pr-1">
              {sortedVolunteers.map((volunteer) => {
                const available =
                  slotId && parseAvailability(volunteer.availability).includes(slotId);
                return (
                  <label
                    key={volunteer.id}
                    className="flex cursor-pointer items-center justify-between rounded-tile border border-[var(--ef-border)] bg-[var(--ef-tile)] p-3 transition hover:bg-[var(--ef-hover)]"
                  >
                    <span>
                      <strong className="flex items-center gap-2 text-sm font-semibold text-[var(--ef-text)]">
                        {volunteer.name}
                        {available && (
                          <span className="ef-badge ef-badge-ok !py-0.5 !text-[10px]">
                            Disponível
                          </span>
                        )}
                      </strong>
                      <small className="text-[var(--ef-muted)]">
                        {volunteer.congregation || "Sem congregação"}
                      </small>
                    </span>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(volunteer.id)}
                      onChange={() => toggleVolunteer(volunteer.id)}
                      className="h-5 w-5"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        ) : (
          <label className="block">
            <span className="ef-label">Nome do voluntário (Avulso)</span>
            <input
              value={manualName}
              onChange={(event) => setManualName(capitalizeFirst(event.target.value))}
              placeholder="Ex: Irmão Joãozinho"
              className="ef-input"
            />
          </label>
        )}

        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={manualMode}
            onChange={() => setManualMode((current) => !current)}
            className="h-5 w-5"
          />
          <span className="text-sm font-medium text-[var(--ef-text-2)]">
            Adicionar nome não cadastrado (Avulso)
          </span>
        </label>

        {conflictingVolunteers.length > 0 && (
          <p className="ef-alert ef-alert-danger">
            Atenção: {conflictingVolunteers.map((volunteer) => volunteer.name).join(", ")}{" "}
            {conflictingVolunteers.length === 1 ? "já está escalado" : "já estão escalados"} em outro
            turno neste mesmo horário.
          </p>
        )}
      </div>

      <ModalFooter>
        <Button variant="outline" className="flex-1" onClick={requestClose}>
          Cancelar
        </Button>
        <Button className="flex-1" onClick={handleSave} disabled={!canSave}>
          {isEdit ? "Salvar alterações" : "Criar Escala"}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
