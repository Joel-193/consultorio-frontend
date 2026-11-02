import type { User } from '@/types/user'

/** Sesión persistida en localStorage (token Bearer de Sanctum + usuario). */
export interface StoredSession {
  token: string
  expiresAt: string
  user: User
}

const KEY = 'sesion'

export function readSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as StoredSession
    if (!session.token || isExpired(session.expiresAt)) {
      clearSession()
      return null
    }
    return session
  } catch {
    return null
  }
}

export function saveSession(session: StoredSession) {
  localStorage.setItem(KEY, JSON.stringify(session))
}

export function clearSession() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nada que limpiar.
  }
}

export function isExpired(expiresAt: string) {
  const time = new Date(expiresAt).getTime()
  return Number.isNaN(time) || time <= Date.now()
}
