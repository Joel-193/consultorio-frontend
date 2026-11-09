import { createContext } from 'react'
import type { User } from '@/types/user'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

export interface AuthContextValue {
  status: AuthStatus
  user: User | null
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
  /** Vuelve a pedir `GET /me` y actualiza el usuario guardado. */
  me: () => Promise<User>
  /** Reemplaza el usuario de la sesión (p. ej. tras cambiar su foto) sin pedir `GET /me`. */
  updateUser: (user: User) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
