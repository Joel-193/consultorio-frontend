import { minutesToTime, timeToMinutes } from '@/lib/dates'
import type { AvailableSlots } from '@/types/appointment'

/** Paso de las horas de inicio y fin (igual que `paso_minutos` de la API). */
export const PASO_MINUTOS = 15
/** Duración por defecto si el tipo de consulta no sugiere una. */
export const DURACION_POR_DEFECTO = 30

type Intervalos = AvailableSlots['intervalos']

/** Rango libre que contiene el inicio `HH:mm`, con al menos 15 min libres después. */
function intervalOf(intervalos: Intervalos, inicio: string) {
  const start = timeToMinutes(inicio)
  return intervalos.find((i) => timeToMinutes(i.inicio) <= start && start + PASO_MINUTOS <= timeToMinutes(i.fin))
}

/** Inicios libres cada 15 min. */
export function startOptions(intervalos: Intervalos) {
  return intervalos.flatMap((i) => {
    const options: string[] = []
    for (let t = timeToMinutes(i.inicio); t + PASO_MINUTOS <= timeToMinutes(i.fin); t += PASO_MINUTOS) {
      options.push(minutesToTime(t))
    }
    return options
  })
}

/** Fines posibles para un inicio: cada 15 min hasta el primer límite (fin del turno, siguiente cita o bloqueo). */
export function endOptions(intervalos: Intervalos, inicio: string) {
  const interval = inicio ? intervalOf(intervalos, inicio) : undefined
  if (!interval) return []
  const options: string[] = []
  for (let t = timeToMinutes(inicio) + PASO_MINUTOS; t <= timeToMinutes(interval.fin); t += PASO_MINUTOS) {
    options.push(minutesToTime(t))
  }
  return options
}

/** Fin sugerido (`inicio + duración`) si cabe en el rango libre; si no, `null`. */
export function suggestedEnd(intervalos: Intervalos, inicio: string, duracion: number) {
  const fin = minutesToTime(timeToMinutes(inicio) + duracion)
  return endOptions(intervalos, inicio).includes(fin) ? fin : null
}

/** Minutos entre dos horas `HH:mm`. */
export const minutesBetween = (inicio: string, fin: string) => timeToMinutes(fin) - timeToMinutes(inicio)
