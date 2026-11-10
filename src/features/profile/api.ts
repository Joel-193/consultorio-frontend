import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/auth/useAuth'
import { api } from '@/lib/api'
import type { Resource } from '@/types/api'
import type { User } from '@/types/user'

export interface PasswordInput {
  current_password: string
  password: string
  password_confirmation: string
}

/** `PUT /me/password` admite 6 intentos por minuto (`throttle:6,1`). */
export const MENSAJE_PASSWORD_429 =
  'Demasiados intentos de cambiar la contraseña. Espere un minuto e intente de nuevo.'

/** `PUT /me/password`: cambia la propia contraseña y cierra las otras sesiones (la actual sigue). */
export function useChangePassword() {
  return useMutation({
    mutationFn: (input: PasswordInput) => api.put<void>('/me/password', input),
  })
}

export interface ProfileInput {
  nombre: string
  telefono: string
}

/** `PUT /me`: el propio usuario cambia su nombre y su celular; la sesión se actualiza al instante. */
export function useUpdateProfile() {
  const queryClient = useQueryClient()
  const { updateUser } = useAuth()
  return useMutation({
    mutationFn: (input: ProfileInput) => api.put<Resource<User>>('/me', input).then((r) => r.data),
    onSuccess: (user) => {
      updateUser(user)
      // La tabla de Usuarios del admin muestra estos datos.
      return queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}
