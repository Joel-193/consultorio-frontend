/** Reportes y dashboard (ver API.md › Reportes y dashboard). Solo totales: sin datos clínicos. */
import type { EstadoCita } from './appointment'

export type PeriodoReporte = 'month' | 'year'

/** Una fila de `fn_ingresos_por_periodo`: un día (reporte del mes) o un mes (reporte del año). */
export interface IncomeRow {
  /** `yyyy-MM-dd`: el día, o el primer día del mes. */
  periodo: string
  efectivo_cantidad: number
  efectivo_total: number
  transferencias_cantidad: number
  transferencias_total: number
  pendientes_cantidad: number
  pendientes_total: number
  anulados_cantidad: number
  /** Efectivo + transferencias confirmadas. */
  total_cobrado: number
}

/** `GET /reports/payments` */
export interface IncomeReport {
  periodo: PeriodoReporte
  anio: number
  mes: number | null
  desde: string
  /** Hasta hoy: los días o meses que aún no llegan no aparecen. */
  hasta: string
  agrupacion: 'dia' | 'mes'
  filas: IncomeRow[]
  totales: Omit<IncomeRow, 'periodo'>
  por_servicio: { service_id: number; servicio: string; cantidad: number; total: number }[]
}

/** `GET /dashboard` */
export interface Dashboard {
  fecha: string
  resumen: {
    citas_hoy: number
    citas_atendidas_hoy: number
    citas_programadas_hoy: number
    pacientes_activos: number
    pacientes_nuevos_mes: number
    ingresos_hoy: number
    ingresos_mes: number
    transferencias_pendientes: number
    monto_pendiente: number
  }
  citas_por_estado_mes: { estado: EstadoCita; cantidad: number }[]
  ingresos_ultimos_meses: { periodo: string; total_cobrado: number }[]
}
