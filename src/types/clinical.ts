import type { EstadoPagoConsulta } from './payment'
import type { PrenatalControl, PrenatalControlInput } from './pregnancy'

/** Historia clínica y consultas (solo médico; API.md › Historia clínica y Consultas). */

export interface MedicalHistory {
  /** `null` si aún no se ha registrado (la API devuelve una vacía). */
  id: number | null
  patient_id: number
  menarquia: number | null
  ciclos: string | null
  gestas: number | null
  partos: number | null
  abortos: number | null
  cesareas: number | null
  /** `yyyy-MM-dd` */
  fum: string | null
  metodo_anticonceptivo: string | null
  /** `yyyy-MM-dd` */
  ultimo_pap: string | null
  alergias: string | null
  antecedentes_patologicos: string | null
  antecedentes_familiares: string | null
  created_at: string | null
  updated_at: string | null
}

/** Body de `PUT /patients/{id}/history` (crea o actualiza). */
export type MedicalHistoryInput = Omit<MedicalHistory, 'id' | 'patient_id' | 'created_at' | 'updated_at'> & {
  gestas: number
  partos: number
  abortos: number
  cesareas: number
}

export interface Consultation {
  id: number
  /** `yyyy-MM-dd` */
  fecha: string
  motivo: string
  examen_fisico: string | null
  diagnostico: string
  cie10: string | null
  tratamiento: string | null
  indicaciones: string | null
  appointment_id: number | null
  patient: { id: number; nombre_completo: string; numero_historia: string; deleted_at: string | null }
  medico: { id: number; nombre: string }
  /** Control prenatal vinculado; solo en el detalle, el alta y la corrección (no en listados). */
  control_prenatal?: PrenatalControl | null
  /** Pagos de la consulta (lo único de pagos que ve el médico). */
  estado_pago: EstadoPagoConsulta
  created_at: string
  updated_at: string
}

/** Campos clínicos que se pueden corregir con `PUT /consultations/{id}`. */
export interface ConsultationClinicalInput {
  motivo: string
  diagnostico: string
  examen_fisico: string | null
  cie10: string | null
  tratamiento: string | null
  indicaciones: string | null
}

/** Body de `POST /consultations`. */
export interface ConsultationInput extends ConsultationClinicalInput {
  patient_id: number
  appointment_id?: number
  /** Solo sin cita; con cita la fecha es la de la cita. */
  fecha?: string
  /** Control del embarazo en curso, guardado en la misma transacción. */
  control_prenatal?: PrenatalControlInput
}
