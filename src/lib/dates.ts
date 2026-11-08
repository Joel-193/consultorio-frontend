import { addDays, format, isValid, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

/** Zona horaria del consultorio (la de la API). */
export const ZONA_HORARIA = 'America/Guayaquil'

/** `yyyy-MM-dd` o ISO 8601 de la API → `dd/MM/yyyy` en pantalla. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = parseISO(value)
  return isValid(date) ? format(date, 'dd/MM/yyyy', { locale: es }) : '—'
}

/** `yyyy-MM-dd` → `jueves, 05/11/2026`. */
export function formatDateLong(value: string | null | undefined): string {
  if (!value) return '—'
  const date = parseISO(value)
  return isValid(date) ? format(date, "EEEE, dd/MM/yyyy", { locale: es }) : '—'
}

/** ISO 8601 de la API → `dd/MM/yyyy HH:mm` (24 h). */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = parseISO(value)
  return isValid(date) ? format(date, 'dd/MM/yyyy HH:mm', { locale: es }) : '—'
}

/** Fecha local → `yyyy-MM-dd` para la API. */
export function toApiDate(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

const zonedFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/**
 * Fecha y hora actuales en la zona del consultorio, sin importar la zona del navegador:
 * `{ date: 'yyyy-MM-dd', time: 'HH:mm' }`.
 */
export function nowInZone() {
  const parts = Object.fromEntries(zonedFormatter.formatToParts(new Date()).map((p) => [p.type, p.value]))
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` }
}

/** Día `yyyy-MM-dd` de un instante, visto en la zona del consultorio. */
export function zonedDate(date: Date) {
  const parts = Object.fromEntries(zonedFormatter.formatToParts(date).map((p) => [p.type, p.value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

/** Hora `HH:mm` de un instante, vista en la zona del consultorio. */
export function zonedTime(date: Date) {
  const parts = Object.fromEntries(zonedFormatter.formatToParts(date).map((p) => [p.type, p.value]))
  return `${parts.hour}:${parts.minute}`
}

/** Hoy en `yyyy-MM-dd`, en la zona del consultorio. */
export const todayApi = () => nowInZone().date

/** Suma días a una fecha `yyyy-MM-dd`. */
export const addDaysApi = (value: string, days: number) => toApiDate(addDays(parseISO(value), days))

/** `HH:mm` → minutos desde las 00:00. */
export const timeToMinutes = (time: string) => {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

/** Minutos desde las 00:00 → `HH:mm` (admite 24:00). */
export const minutesToTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

/** Minutos → `45 min`, `1 h`, `1 h 15 min`. */
export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}
