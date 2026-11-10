import type { Rol } from './user'

export type TipoNotificacion =
  | 'turno_editado'
  | 'turno_eliminado'
  | 'bloqueo_creado'
  | 'bloqueo_editado'
  | 'ausencia_creada'
  | 'ausencia_terminada'
  | 'embarazo_sin_cierre'

/** Cita afectada, tal como estaba al hacerse el cambio. El admin la recibe sin `paciente`. */
export interface CitaNotificada {
  id: number
  /** `yyyy-MM-dd` */
  fecha: string
  /** `HH:mm` */
  hora: string
  /** Desde el 08/11/2026; las notificaciones anteriores no lo traen. */
  hora_fin?: string | null
  paciente?: string
}

/**
 * `GET /notifications`: aviso de un cambio de horario que dejó citas por reprogramar, o aviso del sistema
 * (`embarazo_sin_cierre`, solo al médico).
 */
export interface AppNotification {
  id: number
  tipo: TipoNotificacion
  titulo: string
  mensaje: string
  /** `null` = aviso del sistema (se muestra «Sistema»). */
  creado_por: { id: number; nombre: string; rol: Rol } | null
  /** Primera fecha afectada (`yyyy-MM-dd`), para abrir la agenda; en `embarazo_sin_cierre`, el día del aviso. */
  fecha: string
  citas: CitaNotificada[]
  /** Solo en `embarazo_sin_cierre`. */
  embarazo_id?: number
  /** Solo en `embarazo_sin_cierre`: ficha de la paciente. */
  patient_id?: number
  leida: boolean
  leida_en: string | null
  created_at: string
}
