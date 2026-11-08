import type { BusinessHoursInput, EventInput } from '@fullcalendar/react'
import { addDaysApi, minutesToTime, timeToMinutes } from '@/lib/dates'
import type { Agenda, Appointment, ScheduleBlock } from '@/types/appointment'
import { ESTADO_CITA_VAR, POR_REPROGRAMAR_VAR } from './status-colors'

/** `09:30` + 30 → `10:00`. */
export const addMinutesToTime = (time: string, minutes: number) => minutesToTime(timeToMinutes(time) + minutes)

/**
 * Fecha y hora "de pared" de un texto de FullCalendar (`2026-11-05T09:30:00-05:00`).
 * Se lee del texto, no del `Date`, para no depender de la zona del navegador.
 */
export function wallClock(dateStr: string) {
  return { fecha: dateStr.slice(0, 10), hora: dateStr.slice(11, 16) || '00:00' }
}

/** `horarios` de la API → `businessHours` de FullCalendar (`dia_semana` ISO 1–7 → 0 domingo … 6 sábado). */
export function toBusinessHours(agenda: Agenda): BusinessHoursInput {
  return agenda.horarios.map((h) => ({
    daysOfWeek: [h.dia_semana % 7],
    startTime: h.hora_inicio,
    endTime: h.hora_fin,
  }))
}

/** Paso de la grilla: igual que el de las horas de inicio y fin de las citas. */
export const SLOT_MINUTES = 15

/**
 * Inicio y fin de la grilla horaria: abarca los turnos de atención y también las citas
 * del rango visible, para que ninguna quede oculta si el horario cambió.
 * Se redondea a 30 min para que la grilla empiece en una hora "redonda".
 */
export function gridBounds(agenda: Agenda | undefined) {
  const step = 30
  const starts: number[] = []
  const ends: number[] = []
  for (const h of agenda?.horarios ?? []) {
    starts.push(timeToMinutes(h.hora_inicio))
    ends.push(timeToMinutes(h.hora_fin))
  }
  for (const c of agenda?.citas ?? []) {
    starts.push(timeToMinutes(c.hora_inicio))
    ends.push(timeToMinutes(c.hora_fin))
  }
  if (starts.length === 0) return { slotMinTime: '08:00', slotMaxTime: '18:00' }
  const min = Math.floor(Math.min(...starts) / step) * step
  const max = Math.min(Math.ceil(Math.max(...ends) / step) * step, 24 * 60)
  return { slotMinTime: minutesToTime(min), slotMaxTime: minutesToTime(max) }
}

/** Días `yyyy-MM-dd` de un bloqueo dentro del rango [from, to]. */
function blockDays(block: ScheduleBlock, from: string, to: string) {
  const days: string[] = []
  let day = block.fecha_inicio > from ? block.fecha_inicio : from
  const last = block.fecha_fin < to ? block.fecha_fin : to
  while (day <= last) {
    days.push(day)
    day = addDaysApi(day, 1)
  }
  return days
}

/** Texto del bloqueo con sus horas si no es de día completo. Las ausencias del doctor se distinguen de los cierres. */
export function blockLabel(block: ScheduleBlock) {
  const motivo = block.tipo === 'ausencia_medico' ? `Doctor ausente: ${block.motivo}` : block.motivo
  return block.dia_completo ? motivo : `${motivo} (${block.hora_inicio}–${block.hora_fin})`
}

/**
 * Bloqueos → eventos de fondo, uno por día (así los de día completo y los de unas horas
 * se tratan igual). En la vista de mes van como "todo el día" para que se vean.
 * `overlap: false`: no se puede soltar ni seleccionar sobre ellos.
 */
function blockEvents(agenda: Agenda, monthView: boolean): EventInput[] {
  return agenda.bloqueos.flatMap((block) =>
    blockDays(block, agenda.desde, agenda.hasta).map((day) => {
      const base = {
        id: `bloqueo-${block.id}-${day}`,
        title: blockLabel(block),
        display: 'background',
        // Cierre del consultorio y ausencia del doctor con colores distintos (tokens de index.css).
        color: block.tipo === 'ausencia_medico' ? 'var(--ausencia)' : 'var(--bloqueo)',
        overlap: false,
        extendedProps: { tipo: 'bloqueo' as const, block },
      }
      if (monthView) return { ...base, start: day, end: addDaysApi(day, 1), allDay: true }
      return block.dia_completo
        ? { ...base, start: `${day}T00:00:00`, end: `${addDaysApi(day, 1)}T00:00:00` }
        : { ...base, start: `${day}T${block.hora_inicio}:00`, end: `${day}T${block.hora_fin}:00` }
    }),
  )
}

export interface CitaEventProps {
  tipo: 'cita'
  cita: Appointment
}

/**
 * Citas → eventos. Solo se pueden arrastrar si `canDrag`, están programadas y aún no empiezan.
 * Las de `porReprogramar` van con el color de advertencia y el texto «Por reprogramar» en el título.
 */
function citaEvents(
  agenda: Agenda,
  canDrag: boolean,
  now: { date: string; time: string },
  porReprogramar: ReadonlySet<number>,
): EventInput[] {
  const nowKey = `${now.date}T${now.time}`
  return agenda.citas.map((cita) => {
    const pendiente = cita.estado === 'programada' && porReprogramar.has(cita.id)
    const { color, contrast } = pendiente ? POR_REPROGRAMAR_VAR : ESTADO_CITA_VAR[cita.estado]
    const draggable = canDrag && cita.estado === 'programada' && `${cita.fecha}T${cita.hora_inicio}` > nowKey
    const nombre = cita.patient.deleted_at ? `${cita.patient.nombre_completo} (eliminado)` : cita.patient.nombre_completo
    const conTipo = cita.consultation_type ? `${nombre} · ${cita.consultation_type.nombre}` : nombre
    return {
      id: String(cita.id),
      title: pendiente ? `${conTipo} · Por reprogramar` : conTipo,
      start: `${cita.fecha}T${cita.hora_inicio}:00`,
      end: `${cita.fecha}T${cita.hora_fin}:00`,
      color,
      contrastColor: contrast,
      startEditable: draggable,
      durationEditable: false,
      extendedProps: { tipo: 'cita', cita } satisfies CitaEventProps,
    }
  })
}

/**
 * Eventos del calendario para la vista actual.
 * Arrastrar solo en semana y día (`timeGrid*`); en mes y lista las citas quedan fijas.
 */
export function buildEvents(
  agenda: Agenda | undefined,
  viewType: string,
  canDrag: boolean,
  now: { date: string; time: string },
  porReprogramar: ReadonlySet<number> = new Set(),
): EventInput[] {
  if (!agenda) return []
  const timeGrid = viewType.startsWith('timeGrid')
  return [...citaEvents(agenda, canDrag && timeGrid, now, porReprogramar), ...blockEvents(agenda, viewType.startsWith('dayGrid'))]
}

/** Bloqueos que tocan el rango [from, to] (para el aviso de la vista de lista). */
export function blocksInRange(agenda: Agenda | undefined, from: string, to: string) {
  return (agenda?.bloqueos ?? []).filter((b) => b.fecha_inicio <= to && b.fecha_fin >= from)
}
