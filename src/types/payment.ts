/** Pagos, servicios y cierre de caja (ver API.md › Pagos). */

export type MetodoPago = 'efectivo' | 'transferencia'
export type EstadoPago = 'pagado' | 'pendiente' | 'anulado'
/** Lo que ve el médico en la consulta (los pagos anulados no cuentan). */
export type EstadoPagoConsulta = 'pagado' | 'pendiente' | 'sin_pago'

export const METODO_PAGO_LABELS: Record<MetodoPago, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
}

export const ESTADO_PAGO_LABELS: Record<EstadoPago, string> = {
  pagado: 'Pagado',
  pendiente: 'Pendiente',
  anulado: 'Anulado',
}

export const ESTADO_PAGO_CONSULTA_LABELS: Record<EstadoPagoConsulta, string> = {
  pagado: 'Pagada',
  pendiente: 'Pago por confirmar',
  sin_pago: 'Sin pago',
}

interface UserRef {
  id: number
  nombre: string
}

export interface Payment {
  id: number
  /** Seis dígitos: `"000123"`. */
  numero_recibo: string
  monto: number
  metodo_pago: MetodoPago
  referencia: string | null
  banco: string | null
  estado: EstadoPago
  /** ISO 8601: momento del registro. */
  fecha_pago: string
  observaciones: string | null
  consultation_id: number | null
  patient: {
    id: number
    nombre_completo: string
    cedula: string | null
    numero_historia: string
    deleted_at: string | null
  }
  service: { id: number; nombre: string }
  registrado_por: UserRef
  confirmado_por: UserRef | null
  confirmado_en: string | null
  anulado_por: UserRef | null
  anulado_en: string | null
  motivo_anulacion: string | null
  created_at: string
}

/** Cuerpo de `POST /payments`. */
export interface PaymentInput {
  patient_id: number
  service_id: number
  monto: number
  metodo_pago: MetodoPago
  referencia?: string | null
  banco?: string | null
  /** Cita atendida: el backend vincula el pago a su consulta. */
  appointment_id?: number | null
  observaciones?: string | null
}

export interface Service {
  id: number
  nombre: string
  descripcion: string | null
  precio: number
  activo: boolean
}

export interface CashSummary {
  cantidad: number
  total: number
}

/** `GET /cash-closing?date=` */
export interface CashClosing {
  /** `yyyy-MM-dd` */
  fecha: string
  efectivo: CashSummary
  transferencias_confirmadas: CashSummary
  transferencias_pendientes: CashSummary
  anulados: CashSummary
  total_cobrado: number
  pagos: Payment[]
  /** Foto guardada al cerrar la caja (`POST /cash-closing`), o `null` si el día no se ha cerrado. */
  cierre: CashClosingSnapshot | null
}

export interface CashClosingSnapshot {
  cerrado_por: UserRef
  /** ISO 8601 */
  cerrado_en: string
  total_cobrado: number
  efectivo_total: number
  /** El día cambió después del cierre (pago registrado, confirmado o anulado): hay que volver a cerrar. */
  desactualizado: boolean
}
