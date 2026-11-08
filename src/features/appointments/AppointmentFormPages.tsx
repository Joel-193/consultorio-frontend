import { useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { BackLink } from '@/components/BackLink'
import { ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { formatDate } from '@/lib/dates'
import { useAppointment, useCreateAppointment, useRescheduleAppointment } from './api'
import { AppointmentForm } from './AppointmentForm'
import { useAppointmentNav } from './navigation'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^\d{2}:\d{2}$/

/** `/appointments/new?fecha=&hora=&patient_id=` (solo secretaria). */
export function AppointmentCreatePage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { from, backLabel } = useAppointmentNav()
  const create = useCreateAppointment()

  const fecha = params.get('fecha') ?? ''
  const hora = params.get('hora') ?? ''
  const patientId = Number(params.get('patient_id'))

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        back={<BackLink to={from} label={backLabel} />}
        title="Nueva cita"
        description="Elija el paciente, el tipo de consulta, la fecha y un horario libre."
      />
      <AppointmentForm
        mode="create"
        defaults={{
          fecha: DATE_RE.test(fecha) ? fecha : undefined,
          hora: TIME_RE.test(hora) ? hora : undefined,
          patient_id: Number.isInteger(patientId) && patientId > 0 ? patientId : undefined,
        }}
        onCancel={() => navigate(from)}
        onSubmit={async ({ patient_id, ...rest }) => {
          const cita = await create.mutateAsync({ patient_id, ...rest })
          toast.success(`Cita agendada para ${cita.patient.nombre_completo} el ${formatDate(cita.fecha)} de ${cita.hora_inicio} a ${cita.hora_fin}.`)
          navigate(from, { replace: true })
        }}
      />
    </div>
  )
}

/** `/appointments/:id/edit`: reprogramar (solo secretaria, solo citas programadas). */
export function AppointmentEditPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { from, backLabel } = useAppointmentNav()
  const query = useAppointment(Number.isInteger(id) && id > 0 ? id : null)
  const reschedule = useRescheduleAppointment()
  const cita = query.data

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        back={<BackLink to={from} label={backLabel} />}
        title="Editar cita"
        description={cita ? `${cita.patient.nombre_completo} · ${formatDate(cita.fecha)} ${cita.hora_inicio}–${cita.hora_fin}` : undefined}
      />
      {query.isLoading ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : query.isError || !cita ? (
        <ErrorState
          message={
            !query.error || (query.error instanceof ApiError && query.error.status === 404)
              ? 'La cita no existe.'
              : query.error.message
          }
          onRetry={() => void query.refetch()}
        />
      ) : cita.estado !== 'programada' ? (
        <ErrorState message="Solo se pueden reprogramar citas programadas. Esta cita ya fue atendida, cancelada o marcada como «no asistió»." />
      ) : (
        <AppointmentForm
          key={cita.id}
          mode="edit"
          appointment={cita}
          onCancel={() => navigate(from)}
          onSubmit={async ({ consultation_type_id, fecha, hora_inicio, hora_fin, motivo, observaciones }) => {
            const input = { consultation_type_id, fecha, hora_inicio, hora_fin, motivo, observaciones }
            const updated = await reschedule.mutateAsync({ id: cita.id, input })
            toast.success(`Cita guardada: ${formatDate(updated.fecha)} de ${updated.hora_inicio} a ${updated.hora_fin}.`)
            navigate(from, { replace: true })
          }}
        />
      )}
    </div>
  )
}
