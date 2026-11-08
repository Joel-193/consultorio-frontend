import { ClipboardPlusIcon, RotateCwIcon, TriangleAlertIcon, UserIcon, UserXIcon } from 'lucide-react'
import { Link } from 'react-router'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { DeletedPatientBadge } from '@/features/appointments/status'
import { useLiveMedicalHistory } from '@/features/medical-history/api'
import { nowInZone } from '@/lib/dates'
import type { Appointment } from '@/types/appointment'

interface NextPatientCardProps {
  /** Primera cita programada de hoy; `undefined` si no queda ninguna. */
  cita: Appointment | undefined
  onNoShow: (cita: Appointment) => void
}

/** Tarjeta «Próxima paciente» del médico. */
export function NextPatientCard({ cita, onNoShow }: NextPatientCardProps) {
  const { user } = useAuth()
  const retrasada = !!cita && cita.hora_inicio < nowInZone().time

  return (
    <section aria-labelledby="proxima-titulo">
      <Card>
        <CardHeader className="flex flex-wrap items-center gap-2">
          <CardTitle id="proxima-titulo">Próxima paciente</CardTitle>
          {retrasada && <Badge className="border-transparent bg-warning text-warning-foreground">Retrasada</Badge>}
          {cita?.patient.deleted_at && <DeletedPatientBadge />}
        </CardHeader>
        <CardContent>
          {cita ? (
            <div className="space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-semibold tabular-nums">{cita.hora_inicio}</span>
                <div className="min-w-0">
                  <p className="truncate font-medium">{cita.patient.nombre_completo}</p>
                  <p className="text-sm text-muted-foreground">{cita.patient.numero_historia}</p>
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground uppercase">Motivo</p>
                <p className="break-words whitespace-pre-line">{cita.motivo || '—'}</p>
              </div>
              <Allergies patientId={cita.patient.id} />
              <div className="flex flex-wrap gap-2">
                {can.editClinical(user?.rol, cita.patient) && (
                  <Button asChild>
                    <Link to={`/patients/${cita.patient.id}/consultations/new?cita=${cita.id}`} state={{ from: '/' }}>
                      <ClipboardPlusIcon />
                      Registrar consulta
                    </Link>
                  </Button>
                )}
                <Button variant="outline" asChild>
                  <Link to={`/patients/${cita.patient.id}`} state={{ list: '/' }}>
                    <UserIcon />
                    Ver ficha
                  </Link>
                </Button>
                {retrasada && (
                  <Button variant="outline" onClick={() => onNoShow(cita)}>
                    <UserXIcon />
                    No asistió
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No quedan citas pendientes hoy.</p>
          )}
        </CardContent>
      </Card>
    </section>
  )
}

/**
 * Un error nunca debe parecer ausencia de alergias: «Sin alergias registradas» solo se afirma con la última
 * respuesta correcta. Si el refresco falla, se conservan las alergias conocidas junto a la advertencia.
 */
function Allergies({ patientId }: { patientId: number }) {
  const history = useLiveMedicalHistory(patientId)
  const alergias = history.data?.alergias?.trim()
  // `failureCount`: desde el primer fallo, sin esperar a que terminen los reintentos.
  const fallo = history.isError || history.failureCount > 0

  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground uppercase">Alergias</p>
      {alergias && (
        <p className="flex items-start gap-2 rounded-md bg-warning/15 p-2 font-medium">
          <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-warning-foreground" />
          <span className="min-w-0 break-words whitespace-pre-line">{alergias}</span>
        </p>
      )}
      {fallo ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-md bg-destructive/10 p-2">
          <p className="font-medium text-destructive">
            {alergias ? 'No se pudieron actualizar las alergias' : 'No se pudieron cargar las alergias'}
          </p>
          <Button variant="outline" size="sm" onClick={() => void history.refetch()}>
            <RotateCwIcon />
            Reintentar
          </Button>
        </div>
      ) : history.data ? (
        !alergias && <p className="text-muted-foreground">Sin alergias registradas</p>
      ) : (
        <Skeleton className="h-6 w-48" />
      )}
    </div>
  )
}
