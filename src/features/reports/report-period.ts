import { useSearchParams } from 'react-router'
import { nowInZone } from '@/lib/dates'
import type { PeriodoReporte } from '@/types/report'
import type { IncomeReportParams } from './api'

/** Años que se pueden elegir: el actual y los cuatro anteriores. */
export const AÑOS_ATRAS = 4

export type ReportPeriodParams = IncomeReportParams

export const hoy = () => nowInZone().date.split('-').map(Number) as [number, number, number]

/**
 * Período del reporte guardado en la URL (`period`, `year`, `month`); por defecto, el mes actual. Corrige valores
 * inválidos. `futureMonths`: admite los meses que aún no llegan del año actual (lo planificado, p. ej. ausencias).
 * Al cambiarlo conserva los demás parámetros de la URL.
 */
export function useReportPeriod(futureMonths = false): [ReportPeriodParams, (next: ReportPeriodParams) => void] {
  const [params, setParams] = useSearchParams()
  const [anioHoy, mesHoy] = hoy()
  const period: PeriodoReporte = params.get('period') === 'year' ? 'year' : 'month'
  const yearParam = Number(params.get('year'))
  const year = yearParam >= anioHoy - AÑOS_ATRAS && yearParam <= anioHoy ? yearParam : anioHoy
  const monthParam = Number(params.get('month'))
  const maxMonth = year === anioHoy && !futureMonths ? mesHoy : 12
  const month = monthParam >= 1 && monthParam <= maxMonth ? monthParam : year === anioHoy ? mesHoy : 12

  const set = (next: ReportPeriodParams) =>
    setParams(
      (current) => {
        const result = new URLSearchParams(current)
        result.set('period', next.period)
        result.set('year', String(next.year))
        if (next.period === 'month') result.set('month', String(next.month))
        else result.delete('month')
        return result
      },
      { replace: true },
    )

  return [period === 'year' ? { period, year } : { period, year, month }, set]
}

