export type EstadoCivil = 'soltera' | 'casada' | 'union_libre' | 'divorciada' | 'viuda'

export const ESTADO_CIVIL_LABELS: Record<EstadoCivil, string> = {
  soltera: 'Soltera',
  casada: 'Casada',
  union_libre: 'Unión libre',
  divorciada: 'Divorciada',
  viuda: 'Viuda',
}

export interface Patient {
  id: number
  numero_historia: string
  cedula: string
  nombres: string
  apellidos: string
  nombre_completo: string
  /** `yyyy-MM-dd` */
  fecha_nacimiento: string
  edad: number
  telefono: string | null
  email: string | null
  direccion: string | null
  ocupacion: string | null
  estado_civil: EstadoCivil | null
  created_at: string
  updated_at: string
  /**
   * `null` si está activo. Una cita puede traer un paciente eliminado; su ficha solo la ve el médico
   * (secretaria: 404), en solo lectura.
   */
  deleted_at: string | null
}

/** Body de `POST /patients` y `PUT /patients/{id}`. */
export interface PatientInput {
  /** Al crear: opcional (si se omite se genera `HC-000001`). Al editar no puede quedar vacío. */
  numero_historia?: string
  cedula: string
  nombres: string
  apellidos: string
  fecha_nacimiento: string
  telefono: string | null
  email: string | null
  direccion: string | null
  ocupacion: string | null
  estado_civil: EstadoCivil | null
}
