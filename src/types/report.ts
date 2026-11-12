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

/** Horas de un día o un mes en `GET /reports/availability`. */
export interface AvailabilityHours {
  /** `yyyy-MM-dd`: el día, o el primer día del mes. */
  periodo: string
  /** Horas del horario de atención (0 = no se atiende ese día). */
  horas_turno: number
  horas_cierre: number
  horas_ausencia: number
}

export interface AvailabilityBlock {
  id: number
  tipo: 'ausencia_medico' | 'cierre_consultorio'
  fecha_inicio: string
  fecha_fin: string
  /** `HH:mm`; `null` = día completo. */
  hora_inicio: string | null
  hora_fin: string | null
  motivo: string
  /** Horas de atención que cubre dentro del período. */
  horas_perdidas: number
  /** Citas programadas que cubría al registrarlo. */
  citas_afectadas: number
  registrado_por: string | null
}

/** `GET /reports/availability` (admin y médico). */
export interface AvailabilityReport {
  periodo: PeriodoReporte
  anio: number
  mes: number | null
  desde: string
  hasta: string
  agrupacion: 'dia' | 'mes'
  resumen: {
    horas_turno: number
    horas_cierre: number
    horas_ausencia: number
    horas_disponibles: number
    /** `null` si el período no tiene horas de atención. */
    porcentaje_disponible: number | null
    ausencias: number
    cierres: number
    citas_afectadas: number
  }
  filas: (AvailabilityHours & { citas_afectadas: number })[]
  /** Siempre un elemento por día del período (calendario). */
  dias: AvailabilityHours[]
  bloqueos: AvailabilityBlock[]
  proxima_ausencia: Pick<AvailabilityBlock, 'fecha_inicio' | 'fecha_fin' | 'hora_inicio' | 'hora_fin' | 'motivo'> | null
}
