import { zodResolver } from '@hookform/resolvers/zod'
import { CalendarOffIcon, Loader2Icon, SaveIcon } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { formatDateLong, todayApi } from '@/lib/dates'
import { applyApiErrors } from '@/lib/form-errors'
import type { Appointment, AppointmentInput } from '@/types/appointment'
import { useAvailableSlots } from './api'
import { PatientPicker } from './PatientPicker'

const texto = z.string().trim().max(1000, 'Máximo 1000 caracteres.')

const schema = z.object({
  patient_id: z.number({ error: 'Seleccione el paciente.' }).int().positive('Seleccione el paciente.'),
  fecha: z
    .string()
    .min(1, 'Ingrese la fecha.')
    .refine((v) => v >= todayApi(), 'La fecha no puede ser pasada.'),
  hora: z.string().min(1, 'Seleccione la hora.'),
  motivo: texto,
  observaciones: texto,
})

type FormValues = z.infer<typeof schema>

interface AppointmentFormProps {
  mode: 'create' | 'edit'
  /** Cita a reprogramar (modo edición). */
  appointment?: Appointment
  /** Valores iniciales al crear (desde un espacio del calendario o la ficha del paciente). */
  defaults?: { patient_id?: number; fecha?: string; hora?: string }
  onSubmit: (input: AppointmentInput) => Promise<unknown>
  onCancel: () => void
}

/** Formulario de cita: la hora se elige entre los horarios libres del día (`available-slots`). */
export function AppointmentForm({ mode, appointment, defaults, onSubmit, onCancel }: AppointmentFormProps) {
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      patient_id: appointment?.patient.id ?? defaults?.patient_id ?? 0,
      fecha: appointment?.fecha ?? defaults?.fecha ?? '',
      hora: appointment?.hora ?? defaults?.hora ?? '',
      motivo: appointment?.motivo ?? '',
      observaciones: appointment?.observaciones ?? '',
    },
  })
  const { errors, isSubmitting } = form.formState
  const fecha = useWatch({ control: form.control, name: 'fecha' })
  const hora = useWatch({ control: form.control, name: 'hora' })
  const slots = useAvailableSlots(fecha)

  // Al reprogramar en el mismo día, la hora actual de la cita también es válida
  // (la API la cuenta como ocupada por la propia cita).
  const free = slots.data?.horarios ?? []
  const options =
    appointment && fecha === appointment.fecha && !free.includes(appointment.hora)
      ? [...free, appointment.hora].sort()
      : free
  const slotsReady = slots.isSuccess && slots.data.fecha === fecha
  const horaNoDisponible = slotsReady && hora !== '' && !options.includes(hora)

  const [pendingInput, setPendingInput] = useState<AppointmentInput | null>(null)
  const [saving, setSaving] = useState(false)
  // Guardado con éxito: la pantalla sigue visible un momento mientras se cambia de ruta.
  const [guardado, setGuardado] = useState(false)

  const save = async (input: AppointmentInput) => {
    try {
      await onSubmit(input)
      setGuardado(true)
    } catch (error) {
      if (applyApiErrors(error, form.setError)) {
        // Otro usuario pudo ocupar el horario: se vuelven a pedir las horas libres.
        void slots.refetch()
        const first = Object.keys(form.formState.errors)[0] as keyof FormValues | undefined
        if (first && first !== 'patient_id') form.setFocus(first)
      }
    }
  }

  const submit = form.handleSubmit(async (values) => {
    if (horaNoDisponible) {
      form.setError('hora', { type: 'manual', message: 'Ese horario ya no está disponible. Elija otro.' })
      return
    }
    const input: AppointmentInput = {
      patient_id: values.patient_id,
      fecha: values.fecha,
      hora: values.hora,
      motivo: values.motivo.trim() || null,
      observaciones: values.observaciones.trim() || null,
    }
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

  const busy = isSubmitting || saving
  // Al guardar se refrescan los horarios libres, y ya no incluyen la hora recién reservada. El formulario se sigue viendo
  // mientras se guarda y durante el cambio de ruta: ahí no se avisa. Si la API rechaza la hora (422), el aviso vuelve.
  const avisarNoDisponible = horaNoDisponible && !busy && !guardado

  return (
    <form noValidate onSubmit={submit} className="space-y-4 sm:space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Datos de la cita</CardTitle>
          <CardDescription>Los campos marcados con * son obligatorios.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.patient_id} className="sm:col-span-2">
              <FieldLabel htmlFor="patient_id">Paciente *</FieldLabel>
              {mode === 'edit' && appointment ? (
                <p id="patient_id" className="rounded-md border bg-muted px-3 py-2 text-sm">
                  {appointment.patient.apellidos} {appointment.patient.nombres} · CI {appointment.patient.cedula}
                </p>
              ) : (
                <Controller
                  control={form.control}
                  name="patient_id"
                  render={({ field }) => (
                    <PatientPicker
                      id="patient_id"
                      value={field.value || null}
                      onChange={(patient) => field.onChange(patient?.id ?? 0)}
                      invalid={!!errors.patient_id}
                    />
                  )}
                />
              )}
              <FieldError errors={[errors.patient_id]} />
            </Field>

            <Field data-invalid={!!errors.fecha}>
              <FieldLabel htmlFor="fecha">Fecha *</FieldLabel>
              <Input
                id="fecha"
                type="date"
                min={todayApi()}
                aria-invalid={!!errors.fecha}
                {...form.register('fecha', {
                  onChange: () => form.setValue('hora', '', { shouldValidate: false }),
                })}
              />
              {fecha && !errors.fecha && (
                <FieldDescription className="first-letter:uppercase">{formatDateLong(fecha)}</FieldDescription>
              )}
              <FieldError errors={[errors.fecha]} />
            </Field>

            <Field data-invalid={!!errors.hora || avisarNoDisponible}>
              <FieldLabel htmlFor="hora">Hora *</FieldLabel>
              <Controller
                control={form.control}
                name="hora"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={!fecha || slots.isFetching || (slotsReady && options.length === 0)}
                  >
                    <SelectTrigger id="hora" className="w-full" aria-invalid={!!errors.hora || avisarNoDisponible}>
                      <SelectValue
                        placeholder={
                          !fecha
                            ? 'Primero elija la fecha'
                            : slots.isFetching
                              ? 'Buscando horarios libres…'
                              : slotsReady && options.length === 0
                                ? 'Sin horarios libres'
                                : 'Seleccione la hora'
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {/* La hora elegida se mantiene visible aunque ya no esté libre, para avisar. */}
                      {horaNoDisponible && (
                        <SelectItem value={hora} disabled>
                          {hora}
                          {avisarNoDisponible && ' (no disponible)'}
                        </SelectItem>
                      )}
                      {options.map((h) => (
                        <SelectItem key={h} value={h}>
                          {h}
                          {appointment && fecha === appointment.fecha && h === appointment.hora ? ' (actual)' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {slots.isFetching && <Loader2Icon className="size-4 animate-spin text-muted-foreground" />}
              {slotsReady && slots.data.mensaje && (
                <p className="flex items-start gap-1.5 text-sm text-destructive">
                  <CalendarOffIcon className="mt-0.5 size-4 shrink-0" />
                  {slots.data.mensaje}
                </p>
              )}
              {slotsReady && !slots.data.mensaje && options.length === 0 && (
                <FieldDescription>No quedan horarios libres ese día. Elija otra fecha.</FieldDescription>
              )}
              {avisarNoDisponible && !errors.hora && (
                <FieldError>Las {hora} ya no están disponibles. Elija otra hora.</FieldError>
              )}
              <FieldError errors={[errors.hora]} />
            </Field>

            <Field data-invalid={!!errors.motivo} className="sm:col-span-2">
              <FieldLabel htmlFor="motivo">Motivo</FieldLabel>
              <Textarea id="motivo" rows={2} aria-invalid={!!errors.motivo} {...form.register('motivo')} />
              <FieldError errors={[errors.motivo]} />
            </Field>
            <Field data-invalid={!!errors.observaciones} className="sm:col-span-2">
              <FieldLabel htmlFor="observaciones">Observaciones</FieldLabel>
              <Textarea
                id="observaciones"
                rows={2}
                aria-invalid={!!errors.observaciones}
                {...form.register('observaciones')}
              />
              <FieldError errors={[errors.observaciones]} />
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? <Loader2Icon className="animate-spin" /> : <SaveIcon />}
          {mode === 'create' ? 'Agendar cita' : 'Guardar cambios'}
        </Button>
      </div>

      {mode === 'edit' && appointment && (
        <ConfirmDialog
          open={pendingInput !== null}
          onOpenChange={(open) => !open && setPendingInput(null)}
          pending={saving}
          onConfirm={() => void confirmSave()}
          confirmLabel="Guardar"
          title="¿Guardar los cambios de la cita?"
          description={
            pendingInput && (
              <>
                <p>
                  Cita de <strong className="text-foreground">{appointment.patient.nombre_completo}</strong>
                </p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                  <dt>Antes:</dt>
                  <dd className="text-foreground first-letter:uppercase">
                    {formatDateLong(appointment.fecha)} · {appointment.hora}
                  </dd>
                  <dt>Ahora:</dt>
                  <dd className="font-medium text-foreground first-letter:uppercase">
                    {formatDateLong(pendingInput.fecha)} · {pendingInput.hora}
                  </dd>
                </dl>
                <p>Si cancela, podrá seguir editando el formulario.</p>
              </>
            )
          }
        />
      )}
    </form>
  )
}
