import type { UseQueryResult } from '@tanstack/react-query'
import { CalendarCheckIcon, CalendarOffIcon } from 'lucide-react'
import { useState } from 'react'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { AppointmentSheet } from '@/features/appointments/AppointmentSheet'
import { AppointmentStatusBadge, DeletedPatientBadge } from '@/features/appointments/status'
import { ApiError } from '@/lib/api'
import { zonedTime } from '@/lib/dates'
import type { Agenda, Appointment } from '@/types/appointment'

interface TodayAppointmentsProps {
  query: UseQueryResult<Agenda>
  /** Muestra el teléfono del paciente (secretaria). */
  showPhone?: boolean
}

/**
 * Lista «Citas de hoy». No usa `DataTable` (excepción aprobada en el diseño): un solo día, sin paginación,
 * orden ni filtros. Nunca muestra motivo ni observaciones: la secretaria también la ve.
 */
export function TodayAppointments({ query, showPhone = false }: TodayAppointmentsProps) {
  const [selected, setSelected] = useState<Appointment | null>(null)
  const agenda = query.data
  const bloqueo = agenda?.bloqueos.find((b) => b.dia_completo)

  return (
    <section aria-labelledby="citas-hoy-titulo" className="space-y-4">
      {bloqueo && (
        <Alert>
          <CalendarOffIcon />
          <AlertTitle>Hoy es un día no laborable</AlertTitle>
          <AlertDescription>{bloqueo.motivo}</AlertDescription>
        </Alert>
      )}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <CardTitle id="citas-hoy-titulo">Citas de hoy</CardTitle>
          {query.isRefetchError && (
            <p role="status" className="text-xs text-muted-foreground">
              {query.error instanceof ApiError && query.error.status === 0 ? 'Sin conexión' : 'No se pudo actualizar'}
              {' · '}datos de las {zonedTime(new Date(query.dataUpdatedAt))}
            </p>
          )}
        </CardHeader>
        <CardContent>
          {agenda ? (
            agenda.citas.length === 0 ? (
              <EmptyState icon={CalendarCheckIcon} title="No hay citas hoy" />
            ) : (
              <ul className="divide-y divide-border">
                {agenda.citas.map((cita) => (
                  <li key={cita.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="w-12 shrink-0 font-medium tabular-nums">
                      {cita.hora_inicio}
                      <span className="block text-xs font-normal text-muted-foreground">{cita.hora_fin}</span>
                    </span>
                    <div className="min-w-0 flex-1 sm:flex sm:items-center sm:justify-between sm:gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{cita.patient.nombre_completo}</p>
                        {showPhone && (
                          <p className="text-sm text-muted-foreground tabular-nums">{cita.patient.telefono ?? '—'}</p>
                        )}
                      </div>
                      <div className="mt-1 flex shrink-0 flex-wrap gap-1.5 sm:mt-0">
                        <AppointmentStatusBadge estado={cita.estado} />
                        {cita.patient.deleted_at && <DeletedPatientBadge />}
                      </div>
                    </div>
                    <Button variant="outline" size="sm" className="shrink-0" onClick={() => setSelected(cita)}>
                      Ver detalle
                    </Button>
                  </li>
                ))}
              </ul>
            )
          ) : query.isError ? (
            <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
          ) : (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          )}
        </CardContent>
      </Card>
      <AppointmentSheet
        appointment={selected}
        onClose={() => setSelected(null)}
        from="/"
      />
    </section>
  )
}
