import type { z } from 'zod'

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

/** Editar o eliminar un turno no informa qué citas quedan fuera del horario. */
export const AVISO_AGENDA = 'Revise la Agenda: las citas ya agendadas no cambian.'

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
