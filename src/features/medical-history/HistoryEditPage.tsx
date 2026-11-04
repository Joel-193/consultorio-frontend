import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2Icon, SaveIcon } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { useAuth } from '@/auth/useAuth'
import { can } from '@/auth/permissions'
import { BackLink } from '@/components/BackLink'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { backLabel, useClinicalNav } from '@/features/consultations/navigation'
import { usePatient } from '@/features/patients/api'
import { ApiError } from '@/lib/api'
import { todayApi } from '@/lib/dates'
import { applyApiErrors } from '@/lib/form-errors'
import type { MedicalHistory, MedicalHistoryInput } from '@/types/clinical'
import type { Patient } from '@/types/patient'
import { useMedicalHistory, useUpdateMedicalHistory } from './api'

/** `/patients/:id/history/edit` (solo médico, paciente activo). */
export function HistoryEditPage() {
  const id = Number(useParams().id)
  const { user } = useAuth()
  const navigate = useNavigate()
  const { from, list } = useClinicalNav(`/patients/${id}?tab=historia`)
  const patient = usePatient(id)
  const history = useMedicalHistory(id)
  const update = useUpdateMedicalHistory(id)
  const goBack = (replace = false) => navigate(from, { replace, state: { list } })

  const header = (
    <PageHeader
      back={<BackLink to={from} state={{ list }} label={backLabel(from)} />}
      title="Editar historia clínica"
      description={patient.data ? `${patient.data.nombre_completo} · ${patient.data.numero_historia}` : undefined}
    />
  )

  if (patient.isLoading || history.isLoading) {
    return (
      <div className="mx-auto w-full max-w-4xl">
        {header}
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    )
  }

  const error = patient.error ?? history.error
  if (error || !patient.data || !history.data) {
    const notFound = !error || (error instanceof ApiError && error.status === 404)
    return (
      <div className="mx-auto w-full max-w-4xl">
        {header}
        <ErrorState
          message={notFound ? 'El paciente no existe.' : error.message}
          onRetry={() => void Promise.all([patient.refetch(), history.refetch()])}
        />
      </div>
    )
  }

  // Paciente eliminado: la historia queda en solo lectura.
  if (!can.editClinical(user?.rol, patient.data)) {
    return <Navigate to={`/patients/${id}?tab=historia`} replace state={{ list }} />
  }

  return (
    <div className="mx-auto w-full max-w-4xl">
      {header}
      <HistoryForm
        patient={patient.data}
        history={history.data}
        onCancel={() => goBack()}
        onSubmit={async (input) => {
          await update.mutateAsync(input)
          toast.success('Historia clínica actualizada.')
          goBack(true)
        }}
      />
    </div>
  )
}

const texto = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres.`)
const entero = (min: number, max: number, requerido: boolean) =>
  z
    .string()
    .trim()
    .refine((v) => (requerido ? v !== '' : true), 'Ingrese un número.')
    .refine((v) => v === '' || (/^\d+$/.test(v) && Number(v) >= min && Number(v) <= max), `Entre ${min} y ${max}.`)
const fecha = z.string().refine((v) => !v || v <= todayApi(), 'No puede ser una fecha futura.')

const schema = z.object({
  menarquia: entero(8, 20, false),
  ciclos: texto(255),
  gestas: entero(0, 30, true),
  partos: entero(0, 30, true),
  abortos: entero(0, 30, true),
  cesareas: entero(0, 30, true),
  fum: fecha,
  metodo_anticonceptivo: texto(255),
  ultimo_pap: fecha,
  alergias: texto(5000),
  antecedentes_patologicos: texto(5000),
  antecedentes_familiares: texto(5000),
})

type FormValues = z.infer<typeof schema>

const str = (v: number | string | null) => (v === null ? '' : String(v))

function toFormValues(h: MedicalHistory): FormValues {
  return {
    menarquia: str(h.menarquia),
    ciclos: str(h.ciclos),
    gestas: str(h.gestas ?? 0),
    partos: str(h.partos ?? 0),
    abortos: str(h.abortos ?? 0),
    cesareas: str(h.cesareas ?? 0),
    fum: str(h.fum),
    metodo_anticonceptivo: str(h.metodo_anticonceptivo),
    ultimo_pap: str(h.ultimo_pap),
    alergias: str(h.alergias),
    antecedentes_patologicos: str(h.antecedentes_patologicos),
    antecedentes_familiares: str(h.antecedentes_familiares),
  }
}

function toInput(v: FormValues): MedicalHistoryInput {
  const orNull = (s: string) => s.trim() || null
  return {
    menarquia: v.menarquia ? Number(v.menarquia) : null,
    ciclos: orNull(v.ciclos),
    gestas: Number(v.gestas),
    partos: Number(v.partos),
    abortos: Number(v.abortos),
    cesareas: Number(v.cesareas),
    fum: orNull(v.fum),
    metodo_anticonceptivo: orNull(v.metodo_anticonceptivo),
    ultimo_pap: orNull(v.ultimo_pap),
    alergias: orNull(v.alergias),
    antecedentes_patologicos: orNull(v.antecedentes_patologicos),
    antecedentes_familiares: orNull(v.antecedentes_familiares),
  }
}

interface HistoryFormProps {
  patient: Patient
  history: MedicalHistory
  onSubmit: (input: MedicalHistoryInput) => Promise<unknown>
  onCancel: () => void
}

function HistoryForm({ patient, history, onSubmit, onCancel }: HistoryFormProps) {
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: toFormValues(history) })
  const { errors } = form.formState
  // Los datos válidos esperan aquí hasta que el médico confirme; si cancela, el formulario se conserva.
  const [pending, setPending] = useState<MedicalHistoryInput | null>(null)
  const [saving, setSaving] = useState(false)

  const confirmSave = async () => {
    if (!pending) return
    setSaving(true)
    try {
      await onSubmit(pending)
    } catch (error) {
      if (applyApiErrors(error, form.setError)) {
        const first = Object.keys(form.formState.errors)[0] as keyof FormValues | undefined
        if (first) form.setFocus(first)
      }
    }
    setSaving(false)
    setPending(null)
  }

  const input = (name: keyof FormValues, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <Field data-invalid={!!errors[name]}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Input id={name} aria-invalid={!!errors[name]} {...props} {...form.register(name)} />
      <FieldError errors={[errors[name]]} />
    </Field>
  )
  const numero = (name: keyof FormValues, label: string) =>
    input(name, label, { inputMode: 'numeric', maxLength: 2, autoComplete: 'off' })
  const area = (name: keyof FormValues, label: string) => (
    <Field data-invalid={!!errors[name]}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Textarea id={name} rows={3} maxLength={5000} aria-invalid={!!errors[name]} {...form.register(name)} />
      <FieldError errors={[errors[name]]} />
    </Field>
  )

  return (
    <form noValidate onSubmit={form.handleSubmit((v) => setPending(toInput(v)))} className="space-y-4 sm:space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Antecedentes gineco-obstétricos</CardTitle>
          <CardDescription>Gestas debe ser igual o mayor que partos + abortos + cesáreas.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {numero('gestas', 'Gestas')}
            {numero('partos', 'Partos')}
            {numero('abortos', 'Abortos')}
            {numero('cesareas', 'Cesáreas')}
          </FieldGroup>
          <FieldGroup className="mt-4 grid gap-4 sm:grid-cols-2">
            {numero('menarquia', 'Menarquia (edad)')}
            {input('ciclos', 'Ciclos', { maxLength: 255, placeholder: 'Regulares, 28/5' })}
            {input('fum', 'FUM (fecha de última menstruación)', { type: 'date', max: todayApi() })}
            {input('ultimo_pap', 'Último PAP', { type: 'date', max: todayApi() })}
            {input('metodo_anticonceptivo', 'Método anticonceptivo', { maxLength: 255 })}
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Alergias y antecedentes</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4">
            {area('alergias', 'Alergias')}
            {area('antecedentes_patologicos', 'Antecedentes patológicos')}
            {area('antecedentes_familiares', 'Antecedentes familiares')}
          </FieldGroup>
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2Icon className="animate-spin" /> : <SaveIcon />}
          Guardar historia
        </Button>
      </div>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        pending={saving}
        onConfirm={() => void confirmSave()}
        confirmLabel="Guardar"
        title="¿Guardar la historia clínica?"
        description={
          <>
            Se actualizará la historia de <strong className="text-foreground">{patient.nombre_completo}</strong> (
            {patient.numero_historia}). Si cancela, podrá seguir editando el formulario.
          </>
        }
      />
    </form>
  )
}
