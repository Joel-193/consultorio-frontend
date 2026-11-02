import type { User } from './user'

export interface LoginRequest {
  email: string
  password: string
}

/** `POST /login` → 200. Esta respuesta NO va envuelta en `data`. */
export interface LoginResponse {
  token: string
  token_type: 'Bearer'
  /** ISO 8601, el token vence a las 8 h. */
  expires_at: string
  user: User
}
