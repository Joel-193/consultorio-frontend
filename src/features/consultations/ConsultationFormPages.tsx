import { CalendarXIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { BackLink } from '@/components/BackLink'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAppointment } from '@/features/appointments/api'
import { usePatient } from '@/features/patients/api'
import { ApiError } from '@/lib/api'
import { formatDate, todayApi } from '@/lib/dates'
import { useOngoingPregnancy } from '@/features/pregnancies/api'
import { useConsultation, useCreateConsultation, useUpdateConsultation } from './api'
import { ConsultationForm } from './ConsultationForm'
import { backLabel, useClinicalNav } from './navigation'

function Layout({ back, title, description, children }: { back: ReactNode; title: string; description?: string; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader back={back} title={title} description={description} />
      {children}
    </div>
  )
}

const loading = (
  <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
    <Skeleton className="h-[32rem] w-full rounded-xl" />
    <Skeleton className="h-64 w-full rounded-xl" />
  </div>
)

const errorMessage = (error: Error | null, notFound: string) =>
  !error || (error instanceof ApiError && error.status === 404) ? notFound : error.message

/** `/patients/:id/consultations/new?cita=ID` (solo médico, paciente activo). */
export function ConsultationCreatePage() {
  const patientId = Number(useParams().id)
  const [params] = useSearchParams()
  const citaParam = Number(params.get('cita'))
  const citaId = Number.isInteger(citaParam) && citaParam > 0 ? citaParam : null
  const { user } = useAuth()
  const navigate = useNavigate()
  const { from, list } = useClinicalNav(`/patients/${patientId}?tab=consultas`)
  const patient = usePatient(patientId)
  const cita = useAppointment(citaId)
  const create = useCreateConsultation()
  const pregnancy = useOngoingPregnancy(patientId)

  const p = patient.data
  const back = <BackLink to={from} state={{ list }} label={backLabel(from)} />
  const description = p ? `${p.nombre_completo} · ${p.numero_historia}` : undefined

  if (patient.isLoading || cita.isLoading || pregnancy.isLoading) return <Layout back={back} title="Nueva consulta">{loading}</Layout>

  const error = patient.error ?? cita.error
  if (error || !p || (citaId !== null && !cita.data)) {
    return (
      <Layout back={back} title="Nueva consulta">
        <ErrorState
          message={errorMessage(error, citaId ? 'El paciente o la cita no existen.' : 'El paciente no existe.')}
          onRetry={() => void Promise.all([patient.refetch(), citaId && cita.refetch()])}
        />
      </Layout>
    )
  }

  // Paciente eliminado: historial en solo lectura, sin consultas nuevas.
  if (!can.editClinical(user?.rol, p)) {
    return <Navigate to={`/patients/${patientId}?tab=consultas`} replace state={{ list }} />
  }

  const c = cita.data
  // La cita ya tenía consulta al abrir la página. Tras registrar, la cita se refresca con su
  // `consultation_id`: ahí manda la navegación de `onSubmit` (volver al origen).
  if (c?.consultation_id && create.isIdle) return <Navigate to={`/consultations/${c.consultation_id}`} replace state={{ from, list }} />

  const citaInvalida =
    c && (c.patient.id !== patientId
      ? 'La cita no corresponde a este paciente.'
      : c.estado === 'cancelada' || c.estado === 'no_asistio'
        ? 'La cita fue cancelada o el paciente no asistió.'
        : c.fecha > todayApi()
          ? 'La cita aún no llega: podrá registrar la consulta desde el día de la cita.'
          : null)

  if (citaInvalida) {
    return (
      <Layout back={back} title="Nueva consulta" description={description}>
        <Card>
          <EmptyState
            icon={CalendarXIcon}
            title="No se puede registrar la consulta desde esta cita"
            description={citaInvalida}
            action={
              <Button asChild variant="outline">
                <Link to={from} state={{ list }}>
                  Volver
                </Link>
              </Button>
            }
          />
        </Card>
      </Layout>
    )
  }

  return (
    <Layout back={back} title="Nueva consulta" description={description}>
      <ConsultationForm
        mode="create"
        patientId={patientId}
        patientLabel={`${p.nombre_completo} (${p.numero_historia})`}
        fixedDate={c?.fecha}
        defaultMotivo={c?.motivo ?? undefined}
        // Si no se pudo cargar, el formulario sigue sin la sección: la consulta no depende del control.
        pregnancy={pregnancy.data}
        context={
          c
            ? `Cita del ${formatDate(c.fecha)} de ${c.hora_inicio} a ${c.hora_fin}. Al registrar la consulta, la cita queda como atendida.`
            : undefined
        }
        onCancel={() => navigate(from, { state: { list } })}
        onSubmit={async ({ fecha, ...clinica }) => {
          await create.mutateAsync({
            ...clinica,
            patient_id: patientId,
            ...(c ? { appointment_id: c.id } : { fecha }),
          })
          const conControl = clinica.control_prenatal ? ' con su control prenatal' : ''
          toast.success(
            c ? `Consulta registrada${conControl}. La cita quedó como atendida.` : `Consulta registrada${conControl}.`,
          )
          navigate(from, { replace: true, state: { list } })
        }}
      />
    </Layout>
  )
}

/** `/consultations/:id/edit` (solo el médico autor, paciente activo). */
export function ConsultationEditPage() {
  const id = Number(useParams().id)
  const { user } = useAuth()
  const navigate = useNavigate()
  const { from, list } = useClinicalNav(`/consultations/${id}`)
  const query = useConsultation(id)
  const update = useUpdateConsultation(id)
  const consulta = query.data

  const back = <BackLink to={from} state={{ list }} label={backLabel(from)} />
  const description = consulta
    ? `${consulta.patient.nombre_completo} · ${consulta.patient.numero_historia} · ${formatDate(consulta.fecha)}`
    : undefined

  if (query.isLoading) return <Layout back={back} title="Corregir consulta">{loading}</Layout>

  if (query.isError || !consulta) {
    return (
      <Layout back={back} title="Corregir consulta">
        <ErrorState message={errorMessage(query.error, 'La consulta no existe.')} onRetry={() => query.refetch()} />
      </Layout>
    )
  }

  if (!can.editConsultation(user, consulta)) {
    return <Navigate to={`/consultations/${id}`} replace state={{ from, list }} />
  }

  return (
    <Layout back={back} title="Corregir consulta" description={description}>
      <ConsultationForm
        key={consulta.id}
        mode="edit"
        patientId={consulta.patient.id}
        patientLabel={`${consulta.patient.nombre_completo} (${consulta.patient.numero_historia})`}
        consulta={consulta}
        context="El paciente, la cita y la fecha no se pueden cambiar."
        onCancel={() => navigate(from, { state: { list } })}
        onSubmit={async ({ motivo, diagnostico, examen_fisico, cie10, tratamiento, indicaciones }) => {
          // La fecha no se corrige: solo los campos clínicos.
          await update.mutateAsync({ motivo, diagnostico, examen_fisico, cie10, tratamiento, indicaciones })
          toast.success('Consulta corregida.')
          navigate(from, { replace: true, state: { list } })
        }}
      />
    </Layout>
  )
}
