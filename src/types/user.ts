export type Rol = 'admin' | 'medico' | 'secretaria'

export interface User {
  id: number
  nombre: string
  email: string
  rol: Rol
  activo: boolean
  created_at: string
  updated_at: string
}

export const ROL_LABELS: Record<Rol, string> = {
  admin: 'Administrador',
  medico: 'Médico',
  secretaria: 'Secretaria',
}
