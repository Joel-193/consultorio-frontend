import { ArchiveRestoreIcon } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { BackLink } from '@/components/BackLink'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { checkCedula, useCreatePatient, usePatient, useRestorePatient, useUpdatePatient } from './api'
import { usePatientNav } from './navigation'
import { PatientForm } from './PatientForm'

/** `/patients/new` (solo secretaria). */
export function PatientCreatePage() {
  const navigate = useNavigate()
  const { list, listLabel } = usePatientNav()
  const create = useCreatePatient()
  const restore = useRestorePatient()
  // Cédula de un paciente eliminado: la API envía su id solo si el usuario puede restaurarlo.
  const [trashed, setTrashed] = useState<{ id: number; cedula: string } | null>(null)
  const [confirming, setConfirming] = useState(false)
  const confirmRestore = async () => {
    if (!trashed) return
    try {
      const patient = await restore.mutateAsync(trashed.id)
      toast.success(`Paciente ${patient.nombre_completo} restaurado (${patient.numero_historia}).`)
      navigate(`/patients/${patient.id}`, { replace: true, state: { list } })
    } catch {
      // El toast global ya informa el error (p. ej. 409 si alguien lo restauró antes).
      setConfirming(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader
        back={<BackLink to={list} label={listLabel} />}
        title="Nuevo paciente"
        description="Registre los datos básicos del paciente."
      />
      {trashed && (
        <Alert className="mb-4">
          <ArchiveRestoreIcon />
          <AlertTitle>La cédula {trashed.cedula} pertenece a un paciente eliminado</AlertTitle>
          <AlertDescription>
            <p>Puede restaurarlo con su número de historia e historia clínica, en lugar de registrarlo de nuevo.</p>
            <Button variant="outline" size="sm" className="mt-2" onClick={() => setConfirming(true)}>
              <ArchiveRestoreIcon />
              Restaurar paciente
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <PatientForm
        mode="create"
        checkCedula={checkCedula}
        onTrashedChange={setTrashed}
        onCancel={() => navigate(list)}
        onSubmit={async (input) => {
          setTrashed(null)
          try {
            const patient = await create.mutateAsync(input)
            toast.success(`Paciente ${patient.nombre_completo} registrado (${patient.numero_historia}).`)
            navigate(list, { replace: true })
          } catch (error) {
            const id = error instanceof ApiError ? error.body.patient_id : undefined
            if (error instanceof ApiError && error.body.codigo === 'paciente_eliminado' && typeof id === 'number') {
              setTrashed({ id, cedula: input.cedula })
            }
            throw error // El formulario muestra el mensaje bajo la cédula.
          }
        }}
      />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        pending={restore.isPending}
        onConfirm={() => void confirmRestore()}
        confirmLabel="Restaurar"
        title="¿Restaurar este paciente?"
        description={
          <>
            Se volverá a activar el paciente con cédula{' '}
            <strong className="text-foreground">{trashed?.cedula}</strong>, con su número de historia e historia
            clínica. Luego se abrirá su ficha. Los datos escritos en este formulario no se guardan.
          </>
        }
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
