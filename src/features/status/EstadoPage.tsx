import { BellIcon, InfoIcon, KeyRoundIcon, ServerIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { readSession } from '@/auth/storage'
import { useNotifications } from '@/features/notifications/api'
import { formatDateTime } from '@/lib/dates'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api'

/** Página de verificación rápida para el admin: versión, sesión y últimos avisos (F-06). */
export function EstadoPage() {
  const expiresAt = readSession()?.expiresAt
  const avisos = useNotifications(false, true)
  const ultimos = avisos.data?.pages[0]?.data.slice(0, 5) ?? []

  return (
    <>
      <PageHeader title="Estado del sistema" description="Datos para comprobar que la aplicación funciona y hasta cuándo dura su sesión." />

      <div className="grid gap-4 md:grid-cols-2">
        <Dato icono={<InfoIcon className="size-4" />} titulo="Versión">
          <p className="font-medium">{__APP_VERSION__}</p>
          <p className="text-sm text-muted-foreground">Compilada el {formatDateTime(__BUILD_FECHA__)}</p>
        </Dato>
        <Dato icono={<KeyRoundIcon className="size-4" />} titulo="Sesión">
          <p className="font-medium">Vence el {formatDateTime(expiresAt)}</p>
          <p className="text-sm text-muted-foreground">Al vencer, la aplicación pide iniciar sesión de nuevo.</p>
        </Dato>
        <Dato icono={<ServerIcon className="size-4" />} titulo="Servidor de la API">
          <p className="break-all font-mono text-sm">{API_URL}</p>
        </Dato>
        <Dato icono={<BellIcon className="size-4" />} titulo="Últimos avisos programados">
          {avisos.isPending && <Skeleton className="h-16 w-full" />}
          {avisos.isError && <ErrorState message="No se pudieron cargar los avisos." onRetry={() => avisos.refetch()} />}
          {avisos.isSuccess && ultimos.length === 0 && <EmptyState title="Sin avisos" description="No hay avisos recientes." />}
          {ultimos.length > 0 && (
            <ul className="space-y-2">
              {ultimos.map((aviso) => (
                <li key={aviso.id} className="text-sm">
                  <p className="font-medium">{aviso.titulo}</p>
                  <p className="text-muted-foreground">{formatDateTime(aviso.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Dato>
      </div>
    </>
  )
}

function Dato({ icono, titulo, children }: { icono: ReactNode; titulo: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {icono}
          {titulo}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">{children}</CardContent>
    </Card>
  )
}
