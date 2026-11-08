import type { z } from 'zod'
import { parseISO } from 'date-fns'
import { addDaysApi, formatDate } from '@/lib/dates'
import type { CitaAfectada, EstadoBloqueo, ScheduleBlock } from '@/types/appointment'
import type { Rol } from '@/types/user'

/** Días en orden ISO, como `dia_semana`. Lista fija: un día sin turnos no llega en la API. */
export const DIAS_SEMANA = [
  { value: 1, label: 'Lunes' },
  { value: 2, label: 'Martes' },
  { value: 3, label: 'Miércoles' },
  { value: 4, label: 'Jueves' },
  { value: 5, label: 'Viernes' },
  { value: 6, label: 'Sábado' },
  { value: 7, label: 'Domingo' },
]

/** Respaldo mientras carga `/schedule/settings` (`max_turnos_por_dia` = `BusinessHour::MAX_TURNOS_POR_DIA`). */
export const MAX_TURNOS_POR_DIA = 8

export const TIME_24H = /^([01]\d|2[0-3]):[0-5]\d$/

/** Al confirmar: las citas que queden fuera las informa la respuesta de la API. */
export const AVISO_TURNO = 'Las citas ya agendadas no se cancelan. Si alguna queda fuera del horario, se le avisará.'

const FORMATO_HORA = 'Use el formato HH:mm de 24 horas, por ejemplo 09:00.'

/** `9:00` → `09:00`. Solo completa la hora; lo demás queda igual para que la validación lo rechace. */
export function normalizeTime(value: string) {
  const time = value.trim()
  return /^\d:[0-5]\d$/.test(time) ? `0${time}` : time
}

/** Reglas de Inicio y Fin, compartidas por los formularios de turnos y de bloqueos. */
export function validateHours(inicio: string, fin: string, ctx: z.RefinementCtx) {
  const start = normalizeTime(inicio)
  const end = normalizeTime(fin)
  const check = (value: string, campo: 'hora_inicio' | 'hora_fin', vacio: string) => {
    if (TIME_24H.test(value)) return
    ctx.addIssue({ code: 'custom', path: [campo], message: value ? FORMATO_HORA : vacio })
  }
  check(start, 'hora_inicio', 'Ingrese la hora de inicio.')
  check(end, 'hora_fin', 'Ingrese la hora de fin.')
  if (TIME_24H.test(start) && TIME_24H.test(end) && start >= end) {
    ctx.addIssue({ code: 'custom', path: ['hora_fin'], message: 'La hora de inicio debe ser anterior a la hora de fin.' })
  }
}

/** Turno del mismo día que se cruza con `inicio`–`fin` (horas `HH:mm`), sin contar el que se edita. */
export function overlappingShift(
  hours: { id: number; dia_semana: number; hora_inicio: string; hora_fin: string }[],
  dia: number,
  inicio: string,
  fin: string,
  ignoreId?: number,
) {
  return hours.find((h) => h.dia_semana === dia && h.id !== ignoreId && inicio < h.hora_fin && h.hora_inicio < fin)
}

/** `25/12/2026` o `24/12/2026 – 26/12/2026`. */
export function blockDates(block: ScheduleBlock) {
  const inicio = formatDate(block.fecha_inicio)
  return block.fecha_inicio === block.fecha_fin ? inicio : `${inicio} – ${formatDate(block.fecha_fin)}`
}

/** `Día completo` o `15:00–19:00`. */
export function blockHours(block: ScheduleBlock) {
  return block.dia_completo ? 'Día completo' : `${block.hora_inicio}–${block.hora_fin}`
}

/** Cita de `citas_afectadas`, solo con lo que el rol puede ver. */
export interface AffectedCita {
  id: number
  fecha: string
  hora_inicio: string
  hora_fin: string
  paciente?: string
}

/** Conserva solo lo que se muestra. Aunque la API ya reduce la cita del admin, aquí tampoco se le deja pasar nada más. */
export function toAffected(citas: CitaAfectada[], rol: Rol | undefined): AffectedCita[] {
  return citas.map(({ id, fecha, hora_inicio, hora_fin, patient }) => ({
    id,
    fecha,
    hora_inicio,
    hora_fin,
    ...(rol === 'medico' && patient && { paciente: patient.nombre_completo }),
  }))
}

export const ESTADO_BLOQUEO_LABELS: Record<EstadoBloqueo, string> = {
  proximo: 'Próximo',
  en_curso: 'En curso',
  pasado: 'Terminado',
}

/** Lunes y domingo (`yyyy-MM-dd`) de la semana de `fecha`. */
export function weekRange(fecha: string) {
  const isoDay = (parseISO(fecha).getDay() + 6) % 7 // 0 = lunes
  const from = addDaysApi(fecha, -isoDay)
  return { from, to: addDaysApi(from, 6) }
}

/** `Doctor ausente hoy 10:00–11:00 · Compras` o `Doctor ausente el 12/11/2026 (todo el día) · Congreso`. */
export function absenceSummary(block: ScheduleBlock, hoy: string) {
  const cuando =
    block.fecha_inicio <= hoy && block.fecha_fin >= hoy
      ? block.fecha_inicio === block.fecha_fin
        ? 'hoy'
        : `hasta el ${formatDate(block.fecha_fin)}`
      : block.fecha_inicio === block.fecha_fin
        ? `el ${formatDate(block.fecha_inicio)}`
        : `del ${formatDate(block.fecha_inicio)} al ${formatDate(block.fecha_fin)}`
  const horas = block.dia_completo ? '(todo el día)' : `${block.hora_inicio}–${block.hora_fin}`
  return `Doctor ausente ${cuando} ${horas} · ${block.motivo}`
}
