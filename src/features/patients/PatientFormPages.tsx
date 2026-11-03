import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { BackLink } from '@/components/BackLink'
import { ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { useCreatePatient, usePatient, useUpdatePatient } from './api'
import { usePatientNav } from './navigation'
import { PatientForm } from './PatientForm'

/** `/patients/new` (solo secretaria). */
export function PatientCreatePage() {
  const navigate = useNavigate()
  const { list } = usePatientNav()
  const create = useCreatePatient()

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader
        back={<BackLink to={list} label="Pacientes" />}
        title="Nuevo paciente"
        description="Registre los datos básicos del paciente."
      />
      <PatientForm
        mode="create"
        onCancel={() => navigate(list)}
        onSubmit={async (input) => {
          const patient = await create.mutateAsync(input)
          toast.success(`Paciente ${patient.nombre_completo} registrado (${patient.numero_historia}).`)
          navigate(list, { replace: true })
        }}
      />
    </div>
  )
}

/** `/patients/:id/edit` (solo secretaria). */
export function PatientEditPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const query = usePatient(id)
  const update = useUpdatePatient(id)
  const { from, list } = usePatientNav()
  // Se vuelve a donde se pulsó "Editar": la tabla o la ficha.
  const back = from ?? `/patients/${id}`
  const backIsList = back.split('?')[0] === '/patients'
  const goBack = (replace = false) => navigate(back, { replace, state: { list } })

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader
        back={<BackLink to={back} state={{ list }} label={backIsList ? 'Pacientes' : 'Ficha del paciente'} />}
        title="Editar paciente"
        description={query.data ? `${query.data.nombre_completo} · ${query.data.numero_historia}` : undefined}
      />
      {query.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      ) : query.isError || !(Number.isInteger(id) && id > 0) ? (
        <ErrorState
          message={!query.error || (query.error instanceof ApiError && query.error.status === 404) ? 'El paciente no existe o fue eliminado.' : query.error.message}
          onRetry={() => query.refetch()}
        />
      ) : query.data ? (
        <PatientForm
          key={query.data.id}
          mode="edit"
          patient={query.data}
          onCancel={() => goBack()}
          onSubmit={async (input) => {
            const patient = await update.mutateAsync(input)
            toast.success(`Datos de ${patient.nombre_completo} actualizados.`)
            goBack(true)
          }}
        />
      ) : null}
    </div>
  )
}
