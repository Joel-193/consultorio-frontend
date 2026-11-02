import { HouseIcon, type LucideIcon, SearchXIcon, ShieldXIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

interface StatusPageProps {
  code: string
  title: string
  description: string
  icon: LucideIcon
}

function StatusPage({ code, title, description, icon: Icon }: StatusPageProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-7" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">Error {code}</p>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="max-w-md text-muted-foreground">{description}</p>
      </div>
      <Button asChild>
        <Link to="/">
          <HouseIcon />
          Ir al inicio
        </Link>
      </Button>
    </div>
  )
}

export function ForbiddenPage() {
  return (
    <StatusPage
      code="403"
      title="No tiene permiso"
      description="Su usuario no tiene acceso a esta sección. Si cree que es un error, comuníquese con el administrador."
      icon={ShieldXIcon}
    />
  )
}

export function NotFoundPage() {
  return (
    <StatusPage
      code="404"
      title="Página no encontrada"
      description="La dirección que intentó abrir no existe o fue movida."
      icon={SearchXIcon}
    />
  )
}
