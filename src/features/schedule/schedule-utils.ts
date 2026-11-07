import type { z } from 'zod'
import { formatDate, timeToMinutes } from '@/lib/dates'
import type { Agenda, Appointment, CitaAfectada, ScheduleBlock } from '@/types/appointment'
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
  hora: string
  paciente?: string
}

/** Conserva solo lo que se muestra. Aunque la API ya reduce la cita del admin, aquí tampoco se le deja pasar nada más. */
export function toAffected(citas: CitaAfectada[], rol: Rol | undefined): AffectedCita[] {
  return citas.map(({ id, fecha, hora, patient }) => ({
    id,
    fecha,
    hora,
    ...(rol === 'medico' && patient && { paciente: patient.nombre_completo }),
  }))
}

/**
 * Citas pendientes dentro de un bloqueo. Repite la regla de `AgendaService::affectedAppointments`.
 * Solo `programada`: las atendidas, canceladas o marcadas «No asistió» nunca cuentan, aunque sean de hoy.
 */
export function pendingForBlock(block: ScheduleBlock, agenda: Agenda): Appointment[] {
  return agenda.citas.filter((cita) => {
    if (cita.estado !== 'programada' || cita.fecha < block.fecha_inicio || cita.fecha > block.fecha_fin) return false
    if (block.dia_completo) return true
    const inicio = timeToMinutes(cita.hora)
    return inicio < timeToMinutes(block.hora_fin!) && timeToMinutes(block.hora_inicio!) < inicio + agenda.duracion_cita
  })
}

/** Cuánto del bloqueo cubre la ventana de la agenda, que termina en `hasta`. */
export function blockCoverage(block: ScheduleBlock, hasta: string): 'completa' | 'parcial' | 'ninguna' {
  if (block.fecha_inicio > hasta) return 'ninguna'
  return block.fecha_fin > hasta ? 'parcial' : 'completa'
}
