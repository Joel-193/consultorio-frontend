import type { Rol } from '@/types/user'

/**
 * Acciones permitidas por rol (tabla de permisos de API.md).
 * Sirve para ocultar botones; el backend igual valida.
 */
export const can = {
  /** Crear, editar y eliminar pacientes. */
  managePatients: (rol: Rol | undefined) => rol === 'secretaria',
}
