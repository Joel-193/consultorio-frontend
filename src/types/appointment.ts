import type { Patient } from './patient'

export type EstadoCita = 'programada' | 'atendida' | 'cancelada' | 'no_asistio'

export const ESTADO_CITA_LABELS: Record<EstadoCita, string> = {
  programada: 'Programada',
  atendida: 'Atendida',
  no_asistio: 'No asistió',
  cancelada: 'Cancelada',
}

export interface Appointment {
  id: number
  /** `yyyy-MM-dd` */
  fecha: string
  /** `HH:mm` (24 h) */
  hora_inicio: string
  /** `HH:mm` (24 h), posterior al inicio. */
  hora_fin: string
  duracion_minutos: number
  /** `null` en citas sin tipo (las anteriores al tipo de consulta). */
  consultation_type: { id: number; nombre: string } | null
  motivo: string | null
  estado: EstadoCita
  observaciones: string | null
  patient: Patient
  /** Solo en `GET /appointments/{id}`. */
  registrado_por?: { id: number; nombre: string }
  /** Solo para el médico: id de la consulta registrada desde esta cita, o `null`. */
  consultation_id?: number | null
  created_at: string
  updated_at: string
}

/** `GET /appointments/to-reschedule`: cita programada que el horario o un bloqueo ya no permiten. */
export type CitaPorReprogramar = Appointment & {
  /** `Día no laborable: <motivo>` o `Fuera del horario de atención`. */
  motivo_reprogramar: string
}

/** Body de `POST /appointments`. */
export interface AppointmentInput {
  patient_id: number
  consultation_type_id: number | null
  fecha: string
  hora_inicio: string
  hora_fin: string
  motivo: string | null
  observaciones: string | null
}

/** Body de `PUT /appointments/{id}` (reprogramar; todos opcionales). */
export type RescheduleInput = Partial<Omit<AppointmentInput, 'patient_id'>>

/** Body de `PATCH /appointments/{id}/status`. */
export interface StatusInput {
  estado: Exclude<EstadoCita, 'programada'>
  observaciones?: string | null
}

/** Turno de atención (`/schedule/hours`). `dia_semana`: 1 lunes … 7 domingo (ISO). */
export interface BusinessHour {
  id: number
  dia_semana: number
  dia: string
  hora_inicio: string
  hora_fin: string
}

/** Body de `POST` y `PUT /schedule/hours`. */
export interface BusinessHourInput {
  dia_semana: number
  hora_inicio: string
  hora_fin: string
}

/** Bloqueo de agenda / día no laborable (`/schedule/blocks`). */
export interface ScheduleBlock {
  id: number
  fecha_inicio: string
  fecha_fin: string
  dia_completo: boolean
  hora_inicio: string | null
  hora_fin: string | null
  motivo: string
  registrado_por?: { id: number; nombre: string }
  created_at: string
  updated_at: string
}

/** Body de `POST` y `PUT /schedule/blocks`. Sin horas: día completo. */
export interface ScheduleBlockInput {
  fecha_inicio: string
  fecha_fin: string
  motivo: string
  hora_inicio?: string
  hora_fin?: string
}

/** Cita de `citas_afectadas`: el médico la recibe con `patient`; el admin, solo con `id`, `fecha` y `hora`. */
export type CitaAfectada = Pick<Appointment, 'id' | 'fecha' | 'hora_inicio' | 'hora_fin'> & { patient?: Patient }

/** Respuesta de `PUT /schedule/hours/{id}`; el `POST` no trae `citas_afectadas`. */
export interface SavedHour {
  data: BusinessHour
  citas_afectadas?: CitaAfectada[]
}

/** Respuesta de `POST` y `PUT /schedule/blocks`. */
export interface SavedBlock {
  data: ScheduleBlock
  citas_afectadas: CitaAfectada[]
}

/** `GET /appointments/agenda?from=&to=` */
export interface Agenda {
  desde: string
  hasta: string
  /** Duración por defecto; cada cita trae su `hora_fin`. */
  duracion_cita: number
  horarios: BusinessHour[]
  citas: Appointment[]
  bloqueos: ScheduleBlock[]
}

/** `GET /schedule/available-slots?date=&ignore_appointment_id=` */
export interface AvailableSlots {
  fecha: string
  /** Duración por defecto (min) si el tipo de consulta no sugiere una. */
  duracion_cita: number
  paso_minutos: number
  duracion_minima: number
  /** Inicios libres cada `paso_minutos`. */
  horarios: string[]
  /** Rangos libres: el fin de una cita llega como máximo al `fin` del rango de su inicio. */
  intervalos: { inicio: string; fin: string }[]
  mensaje: string | null
}
