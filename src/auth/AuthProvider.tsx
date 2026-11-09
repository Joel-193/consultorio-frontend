import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { api, ApiError, setUnauthorizedHandler } from '@/lib/api'
import { queryClient } from '@/lib/query-client'
import type { Resource } from '@/types/api'
import type { LoginResponse } from '@/types/auth'
import type { User } from '@/types/user'
import { AuthContext, type AuthContextValue } from './auth'
import { clearSession, readSession, saveSession, type StoredSession } from './storage'

const MENSAJE_EXPIRADA = 'Su sesión ha expirado. Inicie sesión nuevamente.'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoredSession | null>(readSession)
  // Si hay token guardado, se valida con GET /me antes de decidir si redirigir a /login.
  const [restoring, setRestoring] = useState(() => readSession() !== null)

  const endSession = useCallback(() => {
    clearSession()
    setSession(null)
    queryClient.clear()
  }, [])

  // 401 en cualquier petición → cerrar sesión (RequireAuth redirige a /login).
  useEffect(() => {
    setUnauthorizedHandler(() => {
      endSession()
      toast.info(MENSAJE_EXPIRADA, { id: 'sesion-expirada' })
    })
  }, [endSession])

  // Restaurar la sesión al recargar.
  useEffect(() => {
    const stored = readSession()
    if (!stored) return
    let cancelled = false
    api
      .get<Resource<User>>('/me')
      .then(({ data: user }) => {
        if (cancelled) return
        const updated = { ...stored, user }
        saveSession(updated)
        setSession(updated)
      })
      .catch((error: unknown) => {
        // Sin conexión: se conserva la sesión guardada y se avisa.
        if (!cancelled && error instanceof ApiError && error.status !== 401) toast.error(error.message)
      })
      .finally(() => {
        if (!cancelled) setRestoring(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Cerrar la sesión cuando llegue expires_at (8 h).
  const expiresAt = session?.expiresAt
  useEffect(() => {
    if (!expiresAt) return
    const timer = window.setTimeout(
      () => {
        endSession()
        toast.info(MENSAJE_EXPIRADA, { id: 'sesion-expirada' })
      },
      Math.max(new Date(expiresAt).getTime() - Date.now(), 0),
    )
    return () => window.clearTimeout(timer)
  }, [expiresAt, endSession])

  const login = useCallback(async (email: string, password: string) => {
    const response = await api.post<LoginResponse>('/login', { email, password }, { auth: false })
    const stored: StoredSession = { token: response.token, expiresAt: response.expires_at, user: response.user }
    saveSession(stored)
    queryClient.clear()
    setSession(stored)
    return response.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/logout')
    } catch {
      // Aunque falle (sin red, token vencido) la sesión local se cierra igual.
    }
    // RequireAuth redirige a /login al quedar sin sesión.
    endSession()
  }, [endSession])

  const me = useCallback(async () => {
    const { data: user } = await api.get<Resource<User>>('/me')
    setSession((current) => {
      if (!current) return current
      const updated = { ...current, user }
      saveSession(updated)
      return updated
    })
    return user
  }, [])

  const updateUser = useCallback((user: User) => {
    setSession((current) => {
      if (!current || current.user.id !== user.id) return current
      const updated = { ...current, user }
      saveSession(updated)
      return updated
    })
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      status: restoring ? 'loading' : session ? 'authenticated' : 'unauthenticated',
      user: session?.user ?? null,
      login,
      logout,
      me,
      updateUser,
    }),
    [restoring, session, login, logout, me, updateUser],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
