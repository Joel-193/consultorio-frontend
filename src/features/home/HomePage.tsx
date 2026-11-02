import { useAuth } from '@/auth/useAuth'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ROL_LABELS } from '@/types/user'

export function HomePage() {
  const { user } = useAuth()
  if (!user) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bienvenido(a), {user.nombre}</CardTitle>
        <CardDescription>
          Ingresó como {ROL_LABELS[user.rol].toLowerCase()}. Use el menú para abrir un módulo.
        </CardDescription>
      </CardHeader>
    </Card>
  )
}
