/** Embarazos y controles prenatales (API.md › Embarazos y controles prenatales, solo médico). */

export type PregnancyStatus = 'en_curso' | 'finalizado'
export type PregnancyRisk = 'bajo' | 'alto'

export const ESTADO_EMBARAZO_LABELS: Record<PregnancyStatus, string> = {
  en_curso: 'En curso',
  finalizado: 'Finalizado',
}

export const RIESGO_LABELS: Record<PregnancyRisk, string> = {
  bajo: 'Bajo',
  alto: 'Alto',
}

export interface PrenatalControl {
  id: number
  pregnancy_id: number
  consultation_id: number | null
  /** `yyyy-MM-dd` */
  fecha: string
  semanas_gestacion: number
  peso: number | null
  presion_sistolica: number | null
  presion_diastolica: number | null
  altura_uterina: number | null
  fcf: number | null
  movimientos_fetales: boolean | null
  edema: boolean | null
  observaciones: string | null
  created_at: string
  updated_at: string
}

export interface Pregnancy {
  id: number
  /** `yyyy-MM-dd` */
  fum: string
  /** FUM + 280 días, calculada en el servidor. */
  fpp: string
  /** Semanas cumplidas a hoy; `null` si está finalizado. */
  semanas_actuales: number | null
  estado: PregnancyStatus
  riesgo: PregnancyRisk
  observaciones: string | null
  patient: { id: number; nombre_completo: string; numero_historia: string; deleted_at: string | null }
  controles_count?: number
  /** Solo en `GET /pregnancies/{id}` y en la respuesta del `PUT`. */
  controles?: PrenatalControl[]
  created_at: string
  updated_at: string
}

/** Body de `POST /pregnancies` (con `patient_id`) y `PUT /pregnancies/{id}`. */
export interface PregnancyInput {
  fum: string
  estado: PregnancyStatus
  riesgo: PregnancyRisk
  observaciones: string | null
}

/** Mediciones de un control (todas opcionales). La fecha la pone la consulta o el formulario. */
export interface PrenatalControlInput {
  peso: number | null
  presion_sistolica: number | null
  presion_diastolica: number | null
  altura_uterina: number | null
  fcf: number | null
  movimientos_fetales: boolean | null
  edema: boolean | null
  observaciones: string | null
}
