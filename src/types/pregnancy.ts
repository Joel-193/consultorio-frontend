/** Embarazos y controles prenatales (API.md › Embarazos y controles prenatales, solo médico). */

export type PregnancyStatus = 'en_curso' | 'finalizado'
export type PregnancyRisk = 'bajo' | 'alto'

export const ESTADO_EMBARAZO_LABELS: Record<PregnancyStatus, string> = {
  en_curso: 'En curso',
  finalizado: 'Finalizado',
}

/** `motivo_cierre` (enum `PregnancyClosureReason` del backend). */
export type MotivoCierre =
  | 'parto'
  | 'cesarea'
  | 'aborto_espontaneo'
  | 'aborto_inducido'
  | 'ectopico'
  | 'mola'
  | 'abandono'
  | 'traslado'
  | 'otro'

/** Mismas etiquetas que `PregnancyClosureReason::label()`. */
export const MOTIVO_CIERRE_LABELS: Record<MotivoCierre, string> = {
  parto: 'Parto',
  cesarea: 'Cesárea',
  aborto_espontaneo: 'Aborto espontáneo',
  aborto_inducido: 'Aborto inducido',
  ectopico: 'Embarazo ectópico',
  mola: 'Embarazo molar',
  abandono: 'Abandono (dejó de asistir)',
  traslado: 'Traslado a otro establecimiento',
  otro: 'Otro',
}

/** Motivos agrupados como los lee el médico (y como los nombra el backend en sus mensajes). */
export const MOTIVO_CIERRE_GRUPOS: { label: string; motivos: MotivoCierre[] }[] = [
  { label: 'Parto o cesárea', motivos: ['parto', 'cesarea'] },
  { label: 'Aborto o pérdida', motivos: ['aborto_espontaneo', 'aborto_inducido', 'ectopico', 'mola'] },
  { label: 'Sin desenlace conocido', motivos: ['abandono', 'traslado'] },
  { label: 'Otro', motivos: ['otro'] },
]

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
  /** `null` si está en curso; un antecedente `finalizado` puede no tenerlo. */
  motivo_cierre: MotivoCierre | null
  /** `yyyy-MM-dd`: desenlace, o última fecha con noticias (abandono, traslado). */
  fecha_cierre: string | null
  observaciones_cierre: string | null
  /** Semanas cumplidas en `fecha_cierre` (o `null`). */
  semanas_al_cierre: number | null
  /** En curso con más de 44 semanas desde la FUM: probable abandono. No se cierra solo. */
  sin_cierre_hace_mucho: boolean
  riesgo: PregnancyRisk
  observaciones: string | null
  patient: { id: number; nombre_completo: string; numero_historia: string; deleted_at: string | null }
  controles_count?: number
  /** Solo en `GET /pregnancies/{id}` y en la respuesta del `PUT` y del cierre. */
  controles?: PrenatalControl[]
  created_at: string
  updated_at: string
}

/** Datos del cierre: body de `POST /pregnancies/{id}/close`. */
export interface ClosureInput {
  motivo_cierre: MotivoCierre
  fecha_cierre: string
  observaciones_cierre: string | null
}

/**
 * Body de `POST /pregnancies` (con `patient_id`) y `PUT /pregnancies/{id}` (todo opcional).
 * Los datos de cierre solo van en un embarazo `finalizado`; `estado: 'en_curso'` en `PUT` reabre y los borra.
 */
export interface PregnancyInput {
  fum: string
  estado: PregnancyStatus
  riesgo: PregnancyRisk
  observaciones: string | null
  motivo_cierre?: MotivoCierre | null
  fecha_cierre?: string | null
  observaciones_cierre?: string | null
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
