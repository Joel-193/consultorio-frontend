export type Rol = 'admin' | 'medico' | 'secretaria'

export interface User {
  id: number
  nombre: string
  email: string
  /** Celular (`0991234567`). Obligatorio al crear y editar; las cuentas antiguas pueden tener `null`. */
  telefono: string | null
  rol: Rol
  activo: boolean
  /** Data URI de la foto (`data:image/jpeg;base64,...`) o `null` (se muestran las iniciales). */
  foto: string | null
  created_at: string
  updated_at: string
}

export const ROL_LABELS: Record<Rol, string> = {
  admin: 'Administrador',
  medico: 'Médico',
  secretaria: 'Secretaria',
}
