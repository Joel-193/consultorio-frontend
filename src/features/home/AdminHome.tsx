import { Link } from 'react-router'
import { PageHeader } from '@/components/PageHeader'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { itemsForRol } from '@/layouts/navigation'
import type { User } from '@/types/user'
import { ROL_LABELS } from '@/types/user'

/** Inicio del administrador: accesos a sus módulos, sin consultar la API. */
export function AdminHome({ user }: { user: User }) {
  const modulos = itemsForRol(user.rol).filter((item) => item.to !== '/')

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader
        title={`Bienvenido(a), ${user.nombre}`}
        description={`Ingresó como ${ROL_LABELS[user.rol].toLowerCase()}. Elija un módulo para continuar.`}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {modulos.map(({ to, label, description, icon: Icon }) => (
          <Link key={to} to={to} className="rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            <Card className="h-full transition-colors hover:bg-muted">
              <CardHeader>
                <Icon className="mb-2 size-5 text-muted-foreground" />
                <CardTitle>{label}</CardTitle>
                <CardDescription>{description}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
