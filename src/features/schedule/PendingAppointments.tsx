import type { UseQueryResult } from '@tanstack/react-query'
import { ChevronDownIcon, RotateCwIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DeletedPatientBadge } from '@/features/appointments/status'
import { formatDate } from '@/lib/dates'
import { cn } from '@/lib/utils'
import type { Agenda, ScheduleBlock } from '@/types/appointment'
import { blockCoverage, pendingForBlock } from './schedule-utils'

interface PendingAppointmentsProps {
  block: ScheduleBlock
  query: UseQueryResult<Agenda>
  /** Ventana que cubre la agenda (`yyyy-MM-dd`). */
  hoy: string
  hasta: string
}

/**
 * Citas por reprogramar de un bloqueo. Solo afirma que no hay citas en el rango que de verdad revisó:
 * un error, o una parte del bloqueo fuera de la ventana, nunca parece un cero.
 */
export function PendingAppointments({ block, query, hoy, hasta }: PendingAppointmentsProps) {
  const { user } = useAuth()
  const [abierta, setAbierta] = useState(false)
  const coverage = blockCoverage(block, hasta)

  if (coverage === 'ninguna') {
    return <p className="text-sm text-muted-foreground">Citas sin revisar: faltan más de 62 días</p>
  }
  // El error manda sobre `data`, y desde el primer fallo: un dato viejo no debe parecer «sin citas».
  if (query.isError || query.failureCount > 0) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-medium text-destructive">No se pudieron revisar las citas</p>
        <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
          <RotateCwIcon />
          Reintentar
        </Button>
      </div>
    )
  }
  if (!query.data) return <Skeleton className="h-5 w-48" />

  const citas = pendingForBlock(block, query.data)
  const rango = [
    block.fecha_inicio < hoy && 'desde hoy',
    coverage === 'parcial' && `hasta el ${formatDate(hasta)}`,
  ]
    .filter(Boolean)
    .join(' ')

  if (citas.length === 0) {
    return <p className="text-sm text-muted-foreground">{rango ? `Sin citas ${rango}` : 'Sin citas por reprogramar'}</p>
  }

  const reprograma = can.manageAppointments(user?.rol)

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Button variant="outline" size="sm" aria-expanded={abierta} onClick={() => setAbierta(!abierta)}>
          {citas.length === 1 ? '1 cita por reprogramar' : `${citas.length} citas por reprogramar`}
          <ChevronDownIcon className={cn('transition-transform', abierta && 'rotate-180')} />
        </Button>
        {rango && <p className="text-xs text-muted-foreground">revisado {rango}</p>}
      </div>
      {abierta && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {citas.map((cita) => (
            <li key={cita.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div className="min-w-0">
                <p className="text-sm tabular-nums">
                  {formatDate(cita.fecha)} · {cita.hora}
                </p>
                <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
                  <span className="min-w-0 break-words">{cita.patient.nombre_completo}</span>
                  {cita.patient.deleted_at && <DeletedPatientBadge />}
                </p>
                {reprograma && (
                  <p className="text-sm text-muted-foreground tabular-nums">{cita.patient.telefono ?? '—'}</p>
                )}
              </div>
              {reprograma ? (
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/appointments/${cita.id}/edit`} state={{ from: '/schedule/blocks' }}>
                    Reprogramar
                  </Link>
                </Button>
              ) : (
                <Link
                  to={`/appointments?fecha=${cita.fecha}`}
                  className="text-sm text-primary underline-offset-3 hover:underline"
                >
                  Ver en la agenda
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
