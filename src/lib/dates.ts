import { format, isValid, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

/** `yyyy-MM-dd` o ISO 8601 de la API → `dd/MM/yyyy` en pantalla. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = parseISO(value)
  return isValid(date) ? format(date, 'dd/MM/yyyy', { locale: es }) : '—'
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

/** Hoy en `yyyy-MM-dd` (para `max` de los campos de fecha). */
export const todayApi = () => toApiDate(new Date())
