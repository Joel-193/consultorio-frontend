import { useQueryClient } from '@tanstack/react-query'
import { CalendarClockIcon, ChevronDownIcon, RotateCwIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DeletedPatientBadge } from '@/features/appointments/status'
import { formatDate } from '@/lib/dates'
import { isNotFound } from '@/lib/not-found'
import { cn } from '@/lib/utils'
import type { ScheduleBlock } from '@/types/appointment'
import { scheduleKeys, useAffectedAppointments } from './api'

/**
 * Citas por reprogramar de un bloqueo. El número viene en la lista (`citas_por_reprogramar`); el detalle se pide
 * al desplegar. Un error nunca parece un cero.
 */
export function PendingAppointments({ block }: { block: ScheduleBlock }) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [abierta, setAbierta] = useState(false)
  const query = useAffectedAppointments(block.id, abierta)
  const total = query.data?.length ?? block.citas_por_reprogramar ?? 0

  // El bloqueo se eliminó en otro equipo: la lista está atrasada, no hay nada que revisar.
  const noExiste = isNotFound(query.error)
  useEffect(() => {
    if (noExiste) void queryClient.invalidateQueries({ queryKey: scheduleKeys.blocks })
  }, [noExiste, queryClient])
  if (noExiste) return null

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
  if (total === 0) return <p className="text-sm text-muted-foreground">Sin citas por reprogramar</p>

  const reprograma = can.manageAppointments(user?.rol)
  const citas = query.data ?? []

  return (
    <div className="space-y-2">
      <Button
        variant="outline"
        size="sm"
        className="border-warning/50 text-foreground"
        aria-expanded={abierta}
        onClick={() => setAbierta(!abierta)}
      >
        <CalendarClockIcon className="text-warning" />
        {total === 1 ? '1 cita por reprogramar' : `${total} citas por reprogramar`}
        <ChevronDownIcon className={cn('transition-transform', abierta && 'rotate-180')} />
      </Button>
      {abierta && !query.data && <Skeleton className="h-12 w-full" />}
      {abierta && query.data && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {citas.map((cita) => (
            <li key={cita.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div className="min-w-0">
                <p className="text-sm tabular-nums">
                  {formatDate(cita.fecha)} · {cita.hora_inicio}–{cita.hora_fin}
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
