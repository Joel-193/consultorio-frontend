/** Tipo de consulta (`/consultation-types`). */
export interface ConsultationType {
  id: number
  nombre: string
  /** Duración sugerida en minutos (múltiplo de 15), o `null`. */
  duracion_minutos: number | null
  activo: boolean
}

/** Body de `POST` y `PUT /consultation-types`. */
export type ConsultationTypeInput = Partial<Omit<ConsultationType, 'id'>>
