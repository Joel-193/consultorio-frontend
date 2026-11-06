import { useAuth } from '@/auth/useAuth'
import { AdminHome } from './AdminHome'
import { DoctorHome } from './DoctorHome'
import { SecretaryHome } from './SecretaryHome'

/** Cada rol tiene su componente: así ninguno lanza consultas que la API le negaría. */
export function HomePage() {
  const { user } = useAuth()
  if (!user) return null

  if (user.rol === 'admin') return <AdminHome user={user} />
  if (user.rol === 'secretaria') return <SecretaryHome />
  return <DoctorHome />
}
