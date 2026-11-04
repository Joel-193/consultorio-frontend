import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2Icon, SaveIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { formatDate, todayApi } from '@/lib/dates'
import { applyApiErrors } from '@/lib/form-errors'
import type { Consultation, ConsultationClinicalInput } from '@/types/clinical'
import { ClinicalContextPanel } from './ClinicalContextPanel'

/** Mismo patrón que el backend (se envía en mayúsculas). */
const CIE10_RE = /^[A-Z][0-9][0-9A-Z](\.[0-9A-Z]{1,4})?$/
const texto = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres.`)

const schema = z.object({
  fecha: z.string(),
  motivo: texto(5000).min(1, 'Ingrese el motivo de la consulta.'),
  diagnostico: texto(5000).min(1, 'Ingrese el diagnóstico.'),
  cie10: z
    .string()
    .trim()
    .refine((v) => !v || CIE10_RE.test(v.toUpperCase()), 'Código CIE-10 no válido (p. ej. N76 o N76.0).'),
  examen_fisico: texto(5000),
  tratamiento: texto(5000),
  indicaciones: texto(5000),
})

type FormValues = z.infer<typeof schema>

export interface ConsultationFormSubmit extends ConsultationClinicalInput {
  fecha: string
}

interface ConsultationFormProps {
  mode: 'create' | 'edit'
  patientId: number
  /** Nombre y n.º de historia del paciente, para la confirmación. */
  patientLabel: string
  consulta?: Consultation
  /** Al crear: fecha fija si viene de una cita. */
  fixedDate?: string
  defaultMotivo?: string
  /** Texto bajo el título de la tarjeta (p. ej. "Cita del 05/11/2026 a las 09:30"). */
  context?: ReactNode
  onSubmit: (input: ConsultationFormSubmit) => Promise<unknown>
  onCancel: () => void
}

/** Formulario de consulta con el panel de contexto clínico al costado (o plegable en pantallas pequeñas). */
export function ConsultationForm({
  mode,
  patientId,
  patientLabel,
  consulta,
  fixedDate,
  defaultMotivo,
  context,
  onSubmit,
  onCancel,
}: ConsultationFormProps) {
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fecha: consulta?.fecha ?? fixedDate ?? todayApi(),
      motivo: consulta?.motivo ?? defaultMotivo ?? '',
      diagnostico: consulta?.diagnostico ?? '',
      cie10: consulta?.cie10 ?? '',
      examen_fisico: consulta?.examen_fisico ?? '',
      tratamiento: consulta?.tratamiento ?? '',
      indicaciones: consulta?.indicaciones ?? '',
    },
  })
  const { errors } = form.formState
  const [pending, setPending] = useState<ConsultationFormSubmit | null>(null)
  const [saving, setSaving] = useState(false)
  const dateEditable = mode === 'create' && !fixedDate

  const submit = form.handleSubmit((v) => {
    if (dateEditable && (!v.fecha || v.fecha > todayApi())) {
      form.setError('fecha', { message: v.fecha ? 'La fecha no puede ser futura.' : 'Ingrese la fecha.' })
      return
    }
    const orNull = (s: string) => s.trim() || null
    setPending({
      fecha: v.fecha,
      motivo: v.motivo.trim(),
      diagnostico: v.diagnostico.trim(),
      cie10: orNull(v.cie10.toUpperCase()),
      examen_fisico: orNull(v.examen_fisico),
      tratamiento: orNull(v.tratamiento),
      indicaciones: orNull(v.indicaciones),
    })
  })

  const confirmSave = async () => {
    if (!pending) return
    setSaving(true)
    try {
      await onSubmit(pending)
    } catch (error) {
      if (applyApiErrors(error, form.setError)) {
        // Errores de la cita o del paciente: no tienen campo propio en el formulario.
        const general = error instanceof ApiError && (error.fieldError('appointment_id') ?? error.fieldError('patient_id'))
        if (general) form.setError('root', { message: general })
        const first = Object.keys(form.formState.errors)[0] as keyof FormValues | undefined
        if (first) form.setFocus(first)
      }
    }
    setSaving(false)
    setPending(null)
  }

  const area = (name: keyof FormValues, label: string, rows = 3) => (
    <Field data-invalid={!!errors[name]}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Textarea id={name} rows={rows} maxLength={5000} aria-invalid={!!errors[name]} {...form.register(name)} />
      <FieldError errors={[errors[name]]} />
    </Field>
  )

  return (
    <form noValidate onSubmit={submit} className="grid gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="lg:order-last lg:self-start">
        <ClinicalContextPanel patientId={patientId} excludeId={consulta?.id} />
      </div>

      <div className="min-w-0 space-y-4 sm:space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Datos de la consulta</CardTitle>
            <CardDescription>
              {context ?? 'Los campos marcados con * son obligatorios.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field data-invalid={!!errors.fecha}>
                  <FieldLabel htmlFor="fecha">Fecha</FieldLabel>
                  {dateEditable ? (
                    <Input id="fecha" type="date" max={todayApi()} aria-invalid={!!errors.fecha} {...form.register('fecha')} />
                  ) : (
                    <Input id="fecha" value={formatDate(form.getValues('fecha'))} readOnly disabled />
                  )}
                  {!dateEditable && (
                    <FieldDescription>
                      {mode === 'edit' ? 'La fecha no se puede cambiar.' : 'Es la fecha de la cita.'}
                    </FieldDescription>
                  )}
                  <FieldError errors={[errors.fecha]} />
                </Field>
                <Field data-invalid={!!errors.cie10}>
                  <FieldLabel htmlFor="cie10">CIE-10</FieldLabel>
                  <Input
                    id="cie10"
                    maxLength={8}
                    autoComplete="off"
                    placeholder="N76.0"
                    className="uppercase placeholder:normal-case"
                    aria-invalid={!!errors.cie10}
                    {...form.register('cie10')}
                  />
                  <FieldError errors={[errors.cie10]} />
                </Field>
              </div>
              {area('motivo', 'Motivo *', 2)}
              {area('examen_fisico', 'Examen físico', 4)}
              {area('diagnostico', 'Diagnóstico *', 2)}
              {area('tratamiento', 'Tratamiento', 4)}
              {area('indicaciones', 'Indicaciones', 3)}
            </FieldGroup>
          </CardContent>
        </Card>

        {errors.root?.message && (
          <p role="alert" className="text-sm text-destructive">
            {errors.root.message}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2Icon className="animate-spin" /> : <SaveIcon />}
            {mode === 'create' ? 'Registrar consulta' : 'Guardar corrección'}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        pending={saving}
        onConfirm={() => void confirmSave()}
        confirmLabel={mode === 'create' ? 'Registrar' : 'Guardar'}
        title={mode === 'create' ? '¿Registrar la consulta?' : '¿Guardar la corrección?'}
        description={
          <>
            <p>
              Consulta de <strong className="text-foreground">{patientLabel}</strong> del{' '}
              {pending ? formatDate(pending.fecha) : ''}.
            </p>
            <p>
              {mode === 'create'
                ? 'Las consultas no se pueden eliminar; solo el autor puede corregirlas después.'
                : 'La corrección queda registrada en la auditoría.'}{' '}
              Si cancela, podrá seguir editando el formulario.
            </p>
          </>
        }
      />
    </form>
  )
}
