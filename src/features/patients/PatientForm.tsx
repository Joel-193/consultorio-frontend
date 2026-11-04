import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2Icon, SaveIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cedulaError } from '@/lib/cedula'
import { todayApi } from '@/lib/dates'
import { applyApiErrors } from '@/lib/form-errors'
import type { EstadoCedula } from './api'
import { ESTADO_CIVIL_LABELS, type EstadoCivil, type Patient, type PatientInput } from '@/types/patient'

const SIN_ESTADO = 'sin_especificar'

const optionalText = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres.`)

function buildSchema(mode: 'create' | 'edit') {
  return z.object({
    numero_historia:
      mode === 'edit'
        ? optionalText(20).min(1, 'Ingrese el número de historia.')
        : optionalText(20),
    cedula: z
      .string()
      .trim()
      .min(1, 'Ingrese la cédula.')
      .superRefine((value, ctx) => {
        const error = cedulaError(value)
        if (error) ctx.addIssue({ code: 'custom', message: error })
      }),
    nombres: z.string().trim().min(1, 'Ingrese los nombres.').max(255, 'Máximo 255 caracteres.'),
    apellidos: z.string().trim().min(1, 'Ingrese los apellidos.').max(255, 'Máximo 255 caracteres.'),
    fecha_nacimiento: z
      .string()
      .min(1, 'Ingrese la fecha de nacimiento.')
      .refine((value) => value <= todayApi(), 'La fecha de nacimiento no puede ser futura.'),
    telefono: optionalText(20),
    email: optionalText(255).refine((v) => !v || z.email().safeParse(v).success, 'Ingrese un correo válido.'),
    direccion: optionalText(255),
    ocupacion: optionalText(255),
    estado_civil: z.string(),
  })
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>

function toFormValues(patient?: Patient): FormValues {
  return {
    numero_historia: patient?.numero_historia ?? '',
    cedula: patient?.cedula ?? '',
    nombres: patient?.nombres ?? '',
    apellidos: patient?.apellidos ?? '',
    fecha_nacimiento: patient?.fecha_nacimiento ?? '',
    telefono: patient?.telefono ?? '',
    email: patient?.email ?? '',
    direccion: patient?.direccion ?? '',
    ocupacion: patient?.ocupacion ?? '',
    estado_civil: patient?.estado_civil ?? SIN_ESTADO,
  }
}

/** Campos vacíos → null; número de historia vacío al crear → se omite (lo genera la API). */
function toInput(values: FormValues): PatientInput {
  const orNull = (v: string) => v.trim() || null
  return {
    ...(values.numero_historia.trim() ? { numero_historia: values.numero_historia.trim() } : {}),
    cedula: values.cedula.trim(),
    nombres: values.nombres.trim(),
    apellidos: values.apellidos.trim(),
    fecha_nacimiento: values.fecha_nacimiento,
    telefono: orNull(values.telefono),
    email: orNull(values.email),
    direccion: orNull(values.direccion),
    ocupacion: orNull(values.ocupacion),
    estado_civil: values.estado_civil === SIN_ESTADO ? null : (values.estado_civil as EstadoCivil),
  }
}

interface PatientFormProps {
  mode: 'create' | 'edit'
  patient?: Patient
  onSubmit: (input: PatientInput) => Promise<unknown>
  onCancel: () => void
  /** Alta: consulta si la cédula está libre (`GET /patients/check-cedula`) mientras se escribe. */
  checkCedula?: (cedula: string) => Promise<EstadoCedula>
  /** Cédula de un paciente eliminado (para "Restaurar paciente"), o `null` para quitar el aviso. */
  onTrashedChange?: (trashed: { id: number; cedula: string } | null) => void
}

/** Espera tras la última tecla antes de consultar la cédula. */
const CEDULA_DEBOUNCE_MS = 300
const MENSAJE_CEDULA_ACTIVA = 'Esta cédula ya está registrada.'

export function PatientForm({ mode, patient, onSubmit, onCancel, checkCedula, onTrashedChange }: PatientFormProps) {
  const form = useForm<FormValues>({
    resolver: zodResolver(buildSchema(mode)),
    defaultValues: toFormValues(patient),
  })
  const { errors, isSubmitting } = form.formState

  // --- Verificación de cédula en el alta -------------------------------------------------------
  // Resultados ya obtenidos: una cédula verificada no se vuelve a consultar.
  const cedulaResults = useRef(new Map<string, EstadoCedula>())
  const cedulaInFlight = useRef(new Set<string>())
  // Cédula que hay ahora en el campo: las respuestas de otra cédula se ignoran.
  const currentCedula = useRef('')
  const cedulaTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(cedulaTimer.current), [])

  const showCedulaResult = (cedula: string, result: EstadoCedula) => {
    if (currentCedula.current !== cedula) return
    onTrashedChange?.(result.estado === 'eliminado' ? { id: result.patient_id, cedula } : null)
    if (result.estado === 'activo') form.setError('cedula', { type: 'server', message: MENSAJE_CEDULA_ACTIVA })
  }

  const verifyCedula = async (cedula: string) => {
    if (!checkCedula || cedulaError(cedula)) return // Incompleta o inválida: no se consulta.
    const known = cedulaResults.current.get(cedula)
    if (known) return showCedulaResult(cedula, known)
    if (cedulaInFlight.current.has(cedula)) return
    cedulaInFlight.current.add(cedula)
    try {
      const result = await checkCedula(cedula)
      cedulaResults.current.set(cedula, result)
      showCedulaResult(cedula, result)
    } catch {
      // Sin conexión, 403, 429…: sin aviso ni toast; POST /patients valida al final.
    } finally {
      cedulaInFlight.current.delete(cedula)
    }
  }

  /** Al escribir o pegar: se quita el aviso anterior y se consulta tras una pausa corta. */
  const onCedulaChange = (value: string) => {
    const cedula = value.trim()
    if (!checkCedula || cedula === currentCedula.current) return
    currentCedula.current = cedula
    clearTimeout(cedulaTimer.current)
    onTrashedChange?.(null)
    if (form.getFieldState('cedula').error?.type === 'server') form.clearErrors('cedula')
    if (!cedulaError(cedula)) cedulaTimer.current = setTimeout(() => void verifyCedula(cedula), CEDULA_DEBOUNCE_MS)
  }

  /** Respaldo: al salir del campo se verifica sin esperar. */
  const onCedulaBlur = (value: string) => {
    if (!checkCedula) return
    clearTimeout(cedulaTimer.current)
    void verifyCedula(value.trim())
  }
  const cedulaField = form.register('cedula')

  // Edición: los datos válidos esperan aquí hasta que el usuario confirme en la ventana flotante.
  const [pendingInput, setPendingInput] = useState<PatientInput | null>(null)
  const [saving, setSaving] = useState(false)

  const save = async (input: PatientInput) => {
    try {
      await onSubmit(input)
    } catch (error) {
      // 422 → bajo cada campo. El resto ya lo notifica el toast global.
      if (applyApiErrors(error, form.setError)) {
        const first = Object.keys(form.formState.errors)[0] as keyof FormValues | undefined
        if (first) form.setFocus(first)
      }
    }
  }

  const submit = form.handleSubmit(async (values) => {
    const input = toInput(values)
    if (mode === 'edit') setPendingInput(input)
    else await save(input)
  })

  const confirmSave = async () => {
    if (!pendingInput) return
    setSaving(true)
    await save(pendingInput)
    setSaving(false)
    setPendingInput(null)
  }

  const text = (
    name: Exclude<keyof FormValues, 'estado_civil'>,
    label: string,
    props: React.ComponentProps<typeof Input> = {},
    description?: string,
  ) => (
    <Field data-invalid={!!errors[name]}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Input id={name} aria-invalid={!!errors[name]} {...props} {...form.register(name)} />
      {description && !errors[name] && <FieldDescription>{description}</FieldDescription>}
      <FieldError errors={[errors[name]]} />
    </Field>
  )

  return (
    <form noValidate onSubmit={submit} className="space-y-4 sm:space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Datos de identificación</CardTitle>
          <CardDescription>Los campos marcados con * son obligatorios.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.cedula}>
              <FieldLabel htmlFor="cedula">Cédula *</FieldLabel>
              <Input
                id="cedula"
                aria-invalid={!!errors.cedula}
                inputMode="numeric"
                maxLength={10}
                autoComplete="off"
                autoFocus={mode === 'create'}
                {...cedulaField}
                onChange={(event) => {
                  void cedulaField.onChange(event)
                  onCedulaChange(event.target.value)
                }}
                onBlur={(event) => {
                  void cedulaField.onBlur(event)
                  onCedulaBlur(event.target.value)
                }}
              />
              <FieldError errors={[errors.cedula]} />
            </Field>
            {text(
              'numero_historia',
              mode === 'create' ? 'N.º de historia clínica' : 'N.º de historia clínica *',
              { autoComplete: 'off', placeholder: mode === 'create' ? 'HC-000001' : undefined },
              mode === 'create' ? 'Déjelo vacío para generarlo automáticamente.' : undefined,
            )}
            {text('nombres', 'Nombres *', { autoComplete: 'given-name' })}
            {text('apellidos', 'Apellidos *', { autoComplete: 'family-name' })}
            {text('fecha_nacimiento', 'Fecha de nacimiento *', { type: 'date', max: todayApi() })}
            <Field data-invalid={!!errors.estado_civil}>
              <FieldLabel htmlFor="estado_civil">Estado civil</FieldLabel>
              <Controller
                control={form.control}
                name="estado_civil"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="estado_civil" className="w-full" aria-invalid={!!errors.estado_civil}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={SIN_ESTADO}>Sin especificar</SelectItem>
                      {Object.entries(ESTADO_CIVIL_LABELS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldError errors={[errors.estado_civil]} />
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contacto y otros datos</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            {text('telefono', 'Teléfono', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '0991234567' })}
            {text('email', 'Correo electrónico', { type: 'email', autoComplete: 'email' })}
            {text('ocupacion', 'Ocupación')}
            {text('direccion', 'Dirección', { autoComplete: 'street-address' })}
          </FieldGroup>
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting || saving}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting || saving}>
          {isSubmitting || saving ? <Loader2Icon className="animate-spin" /> : <SaveIcon />}
          {mode === 'create' ? 'Registrar paciente' : 'Guardar cambios'}
        </Button>
      </div>

      {mode === 'edit' && (
        <ConfirmDialog
          open={pendingInput !== null}
          onOpenChange={(open) => !open && setPendingInput(null)}
          pending={saving}
          onConfirm={() => void confirmSave()}
          confirmLabel="Guardar"
          title="¿Guardar los cambios?"
          description={
            <>
              Se actualizarán los datos de{' '}
              <strong className="text-foreground">
                {pendingInput ? `${pendingInput.nombres} ${pendingInput.apellidos}` : ''}
              </strong>
              {patient ? ` (${patient.numero_historia})` : ''}. Si cancela, podrá seguir editando el formulario.
            </>
          }
        />
      )}
    </form>
  )
}
