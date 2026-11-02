import { Navigate, Outlet, useLocation } from 'react-router'
import { ForbiddenPage } from '@/components/StatusPages'
import { FullScreenLoader } from '@/components/FullScreenLoader'
import type { Rol } from '@/types/user'
import { useAuth } from './useAuth'

interface RequireAuthProps {
  /** Si se indica, solo estos roles pueden entrar; el resto ve la página 403. */
  roles?: Rol[]
}

/** Ruta protegida: sin sesión → /login; rol no permitido → 403. */
export function RequireAuth({ roles }: RequireAuthProps) {
  const { status, user } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <FullScreenLoader label="Restaurando sesión…" />

  if (status === 'unauthenticated' || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }

  if (roles && !roles.includes(user.rol)) return <ForbiddenPage />

  return <Outlet />
}
