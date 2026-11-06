import { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useTodayAgenda } from '@/features/appointments/api'
import { AppointmentStatusDialog } from '@/features/appointments/AppointmentStatusDialog'
import type { Appointment } from '@/types/appointment'
import { NextPatientCard } from './NextPatientCard'
import { TodayAppointments } from './TodayAppointments'
import { TodayHeader } from './TodayHeader'

/** Inicio del médico: contadores del día, próxima paciente y citas de hoy. */
export function DoctorHome() {
  const query = useTodayAgenda()
  const citas = query.data?.citas
  const proxima = citas?.find((c) => c.estado === 'programada')
  // Se guarda la cita con la que se abrió: un refresco puede cambiar la próxima con el diálogo abierto.
  const [noAsistio, setNoAsistio] = useState<Appointment | null>(null)

  const contar = (estado: Appointment['estado']) => citas?.filter((c) => c.estado === estado).length ?? 0
  const ausentes = contar('no_asistio')

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      <TodayHeader />
      {citas ? (
        <>
          <section aria-label="Resumen de hoy">
            <dl className="grid grid-cols-3 gap-2 sm:gap-4">
              <Counter label="Citas de hoy" value={citas.length} note={ausentes > 0 ? `${ausentes} no asistió` : undefined} />
              <Counter label="Atendidas" value={contar('atendida')} />
              <Counter label="Pendientes" value={contar('programada')} />
            </dl>
          </section>
          <NextPatientCard key={proxima?.id} cita={proxima} onNoShow={setNoAsistio} />
        </>
      ) : (
        query.isLoading && (
          <>
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
            </div>
            <Skeleton className="h-64 rounded-xl" />
          </>
        )
      )}
      <TodayAppointments query={query} />
      {noAsistio && (
        <AppointmentStatusDialog appointment={noAsistio} estado="no_asistio" onClose={() => setNoAsistio(null)} />
      )}
    </div>
  )
}

function Counter({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <Card size="sm">
      <CardContent>
        <dt className="text-xs text-muted-foreground sm:text-sm">{label}</dt>
        <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
        {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
      </CardContent>
    </Card>
  )
}
