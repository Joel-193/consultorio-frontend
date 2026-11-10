import type { PrenatalControl } from '@/types/pregnancy'

/** Un punto de la tendencia de PA (solo controles con presión registrada). */
export interface BpPoint {
  /** `yyyy-MM-dd` */
  fecha: string
  sistolica: number
  diastolica: number
}

/** Umbrales de alerta (mismos que `controlAlerts`). */
export const SISTOLICA_ALERTA = 140
export const DIASTOLICA_ALERTA = 90

/**
 * Serie de PA en orden cronológico y, por id de control, su posición en la serie
 * (los controles sin PA no tienen punto).
 */
export function bpSeries(controls: PrenatalControl[]): { data: BpPoint[]; indexById: Map<number, number> } {
  const conPa = controls
    .filter((c) => c.presion_sistolica !== null && c.presion_diastolica !== null)
    .toSorted((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.id - b.id))
  return {
    data: conPa.map((c) => ({ fecha: c.fecha, sistolica: c.presion_sistolica!, diastolica: c.presion_diastolica! })),
    indexById: new Map(conPa.map((c, i) => [c.id, i])),
  }
}

/** Rango vertical: incluye siempre las referencias 140 y 90, con un margen. */
export function bpDomain(data: BpPoint[]): [number, number] {
  const min = Math.min(DIASTOLICA_ALERTA, ...data.map((p) => p.diastolica))
  const max = Math.max(SISTOLICA_ALERTA, ...data.map((p) => p.sistolica))
  return [min - 10, max + 10]
}
