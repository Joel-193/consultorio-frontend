import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Resource } from '@/types/api'
import type { AvailabilityReport, Dashboard, IncomeReport, PeriodoReporte } from '@/types/report'

export interface IncomeReportParams {
  period: PeriodoReporte
  year: number
  /** Solo con `period: 'month'`. */
  month?: number
}

/** Los pagos cambian los totales: la clave cuelga de `payments` para que sus mutaciones la invaliden. */
export const reportKeys = {
  dashboard: ['payments', 'dashboard'] as const,
  income: (params: IncomeReportParams) => ['payments', 'report', params] as const,
  /** Depende del horario y los bloqueos: cuelga de `schedule` para que sus cambios la invaliden. */
  availability: (params: IncomeReportParams) => ['schedule', 'availability-report', params] as const,
}

/** `GET /dashboard`: contadores de hoy y del mes, citas por estado e ingresos de seis meses. */
export function useDashboard() {
  return useQuery({
    queryKey: reportKeys.dashboard,
    queryFn: ({ signal }) => api.get<Resource<Dashboard>>('/dashboard', { signal }).then((r) => r.data),
    refetchInterval: 5 * 60_000,
  })
}

/** `GET /reports/payments`: ingresos del mes (por día) o del año (por mes). */
export function useIncomeReport(params: IncomeReportParams) {
  return useQuery<IncomeReport>({
    queryKey: reportKeys.income(params),
    queryFn: ({ signal }) =>
      api.get<Resource<IncomeReport>>('/reports/payments', { query: { ...params }, signal }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
}

/** `GET /reports/availability`: horas de atención perdidas por ausencias y cierres (admin y médico). */
export function useAvailabilityReport(params: IncomeReportParams, enabled = true) {
  return useQuery<AvailabilityReport>({
    queryKey: reportKeys.availability(params),
    queryFn: ({ signal }) =>
      api.get<Resource<AvailabilityReport>>('/reports/availability', { query: { ...params }, signal }).then((r) => r.data),
    placeholderData: keepPreviousData,
    enabled,
  })
}
