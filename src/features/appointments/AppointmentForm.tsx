import { zodResolver } from '@hookform/resolvers/zod'
import { CalendarOffIcon, Loader2Icon, SaveIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useConsultationTypes } from '@/features/consultation-types/api'
import { formatDateLong, formatDuration, todayApi } from '@/lib/dates'
import { applyApiErrors } from '@/lib/form-errors'
import type { Appointment, AppointmentInput } from '@/types/appointment'
import { useAvailableSlots } from './api'
import { ConsultationTypePicker } from './ConsultationTypePicker'
import { PatientPicker } from './PatientPicker'
import { DURACION_POR_DEFECTO, endOptions, minutesBetween, startOptions, suggestedEnd } from './time-range'

const texto = z.string().trim().max(1000, 'Máximo 1000 caracteres.')

const schema = z
  .object({
    patient_id: z.number({ error: 'Seleccione el paciente.' }).int().positive('Seleccione el paciente.'),
    consultation_type_id: z.number().nullable(),
    fecha: z
      .string()
      .min(1, 'Ingrese la fecha.')
      .refine((v) => v >= todayApi(), 'La fecha no puede ser pasada.'),
    hora_inicio: z.string().min(1, 'Seleccione la hora de inicio.'),
    hora_fin: z.string().min(1, 'Seleccione la hora de fin.'),
    motivo: texto,
    observaciones: texto,
  })
  .refine((v) => !v.hora_inicio || !v.hora_fin || v.hora_fin > v.hora_inicio, {
    path: ['hora_fin'],
    message: 'La hora de fin debe ser posterior a la de inicio.',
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

/**
 * Formulario de cita. Inicio y fin se eligen en pasos de 15 min entre los rangos libres del día (`available-slots`):
 * el fin llega como máximo al primer límite (fin del turno, siguiente cita o bloqueo). Al editar, la API cuenta el
 * rango de la propia cita como libre.
 */
export function AppointmentForm({ mode, appointment, defaults, onSubmit, onCancel }: AppointmentFormProps) {
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      patient_id: appointment?.patient.id ?? defaults?.patient_id ?? 0,
      consultation_type_id: appointment?.consultation_type?.id ?? null,
      fecha: appointment?.fecha ?? defaults?.fecha ?? '',
      hora_inicio: appointment?.hora_inicio ?? defaults?.hora ?? '',
      hora_fin: appointment?.hora_fin ?? '',
      motivo: appointment?.motivo ?? '',
      observaciones: appointment?.observaciones ?? '',
    },
  })
  const { errors, isSubmitting } = form.formState
  const fecha = useWatch({ control: form.control, name: 'fecha' })
  const inicio = useWatch({ control: form.control, name: 'hora_inicio' })
  const fin = useWatch({ control: form.control, name: 'hora_fin' })
  const typeId = useWatch({ control: form.control, name: 'consultation_type_id' })
  const slots = useAvailableSlots(fecha, appointment?.id)
  const types = useConsultationTypes(true)
  const duracionSugerida = types.data?.find((t) => t.id === typeId)?.duracion_minutos ?? null

  const slotsReady = slots.isSuccess && slots.data.fecha === fecha
  const intervalos = useMemo(() => (slotsReady ? slots.data.intervalos : []), [slotsReady, slots.data])
  const starts = useMemo(() => startOptions(intervalos), [intervalos])
  const ends = useMemo(() => endOptions(intervalos, inicio), [intervalos, inicio])
  const inicioNoDisponible = slotsReady && inicio !== '' && !starts.includes(inicio)
  const finNoDisponible = slotsReady && !inicioNoDisponible && inicio !== '' && fin !== '' && !ends.includes(fin)
  const [aviso, setAviso] = useState<string | null>(null)

  /** Rellena el fin con la duración del tipo (o 30 min) si cabe; si no, lo deja para elegir. */
  const fillEnd = (start: string, duracion: number, keepIfNoFit: boolean) => {
    const sugerido = suggestedEnd(intervalos, start, duracion)
    if (sugerido) {
      form.setValue('hora_fin', sugerido, { shouldValidate: form.formState.isSubmitted })
      setAviso(null)
      return
    }
    if (!keepIfNoFit) form.setValue('hora_fin', '', { shouldValidate: false })
    setAviso(`La duración sugerida (${formatDuration(duracion)}) no cabe desde las ${start}. Elija la hora de fin.`)
  }

  // Desde un espacio del calendario llega solo el inicio: el fin se rellena cuando se conocen los rangos libres.
  const autoFill = useRef(mode === 'create' && !!defaults?.hora)
  useEffect(() => {
    if (!autoFill.current || !slotsReady || !inicio || fin) return
    autoFill.current = false
    const sugerido = starts.includes(inicio) ? suggestedEnd(intervalos, inicio, duracionSugerida ?? DURACION_POR_DEFECTO) : null
    if (sugerido) form.setValue('hora_fin', sugerido)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo una vez, al tener los rangos libres
  }, [slotsReady])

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
        // Otro usuario pudo ocupar el horario: se vuelven a pedir los rangos libres.
        void slots.refetch()
        const first = Object.keys(form.formState.errors)[0] as keyof FormValues | undefined
        if (first && first !== 'patient_id' && first !== 'consultation_type_id') form.setFocus(first)
      }
    }
  }

  const submit = form.handleSubmit(async (values) => {
    if (inicioNoDisponible) {
      form.setError('hora_inicio', { type: 'manual', message: 'Esa hora ya no está disponible. Elija otra.' })
      return
    }
    if (finNoDisponible) {
      form.setError('hora_fin', { type: 'manual', message: 'Esa hora de fin ya no está disponible. Elija otra.' })
      return
    }
    const input: AppointmentInput = {
      patient_id: values.patient_id,
      consultation_type_id: values.consultation_type_id,
      fecha: values.fecha,
      hora_inicio: values.hora_inicio,
      hora_fin: values.hora_fin,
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
  // Al guardar se refrescan los rangos libres, y ya no incluyen el recién reservado. El formulario se sigue viendo
  // mientras se guarda y durante el cambio de ruta: ahí no se avisa. Si la API rechaza el rango (422), el aviso vuelve.
  const avisarInicio = inicioNoDisponible && !busy && !guardado
  const avisarFin = finNoDisponible && !busy && !guardado
  const duracion = inicio && fin && fin > inicio ? minutesBetween(inicio, fin) : null
  const sinHorarios = slotsReady && starts.length === 0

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

            <Field data-invalid={!!errors.consultation_type_id} className="sm:col-span-2">
              <FieldLabel htmlFor="consultation_type_id">Tipo de consulta</FieldLabel>
              <Controller
                control={form.control}
                name="consultation_type_id"
                render={({ field }) => (
                  <ConsultationTypePicker
                    id="consultation_type_id"
                    value={field.value}
                    current={appointment?.consultation_type}
                    invalid={!!errors.consultation_type_id}
                    onChange={(type) => {
                      field.onChange(type?.id ?? null)
                      if (type?.duracion_minutos && inicio && starts.includes(inicio)) {
                        fillEnd(inicio, type.duracion_minutos, true)
                      }
                    }}
                  />
                )}
              />
              <FieldDescription>Si tiene duración sugerida, rellena la hora de fin.</FieldDescription>
              <FieldError errors={[errors.consultation_type_id]} />
            </Field>

            <Field data-invalid={!!errors.fecha} className="sm:col-span-2">
              <FieldLabel htmlFor="fecha">Fecha *</FieldLabel>
              <Input
                id="fecha"
                type="date"
                min={todayApi()}
                aria-invalid={!!errors.fecha}
                {...form.register('fecha', {
                  onChange: () => {
                    form.setValue('hora_inicio', '', { shouldValidate: false })
                    form.setValue('hora_fin', '', { shouldValidate: false })
                    setAviso(null)
                  },
                })}
              />
              {fecha && !errors.fecha && (
                <FieldDescription className="first-letter:uppercase">{formatDateLong(fecha)}</FieldDescription>
              )}
              {slots.isFetching && <Loader2Icon className="size-4 animate-spin text-muted-foreground" />}
              {slotsReady && slots.data.mensaje && (
                <p className="flex items-start gap-1.5 text-sm text-destructive">
                  <CalendarOffIcon className="mt-0.5 size-4 shrink-0" />
                  {slots.data.mensaje}
                </p>
              )}
              {sinHorarios && !slots.data.mensaje && (
                <FieldDescription>No quedan horarios libres ese día. Elija otra fecha.</FieldDescription>
              )}
              <FieldError errors={[errors.fecha]} />
            </Field>

            <Field data-invalid={!!errors.hora_inicio || avisarInicio}>
              <FieldLabel htmlFor="hora_inicio">Hora de inicio *</FieldLabel>
              <Controller
                control={form.control}
                name="hora_inicio"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value)
                      fillEnd(value, duracionSugerida ?? DURACION_POR_DEFECTO, false)
                    }}
                    disabled={!fecha || slots.isFetching || sinHorarios}
                  >
                    <SelectTrigger id="hora_inicio" className="w-full" aria-invalid={!!errors.hora_inicio || avisarInicio}>
                      <SelectValue
                        placeholder={
                          !fecha
                            ? 'Primero elija la fecha'
                            : slots.isFetching
                              ? 'Buscando horarios libres…'
                              : sinHorarios
                                ? 'Sin horarios libres'
                                : 'Seleccione la hora'
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {/* La hora elegida se mantiene visible aunque ya no esté libre, para avisar. */}
                      {inicioNoDisponible && (
                        <SelectItem value={inicio} disabled>
                          {inicio}
                          {avisarInicio && ' (no disponible)'}
                        </SelectItem>
                      )}
                      {starts.map((h) => (
                        <SelectItem key={h} value={h}>
                          {h}
                          {appointment && fecha === appointment.fecha && h === appointment.hora_inicio ? ' (actual)' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {avisarInicio && !errors.hora_inicio && (
                <FieldError>Las {inicio} ya no están disponibles. Elija otra hora.</FieldError>
              )}
              <FieldError errors={[errors.hora_inicio]} />
            </Field>

            <Field data-invalid={!!errors.hora_fin || avisarFin}>
              <FieldLabel htmlFor="hora_fin">Hora de fin *</FieldLabel>
              <Controller
                control={form.control}
                name="hora_fin"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value)
                      setAviso(null)
                    }}
                    disabled={!inicio || inicioNoDisponible || slots.isFetching}
                  >
                    <SelectTrigger id="hora_fin" className="w-full" aria-invalid={!!errors.hora_fin || avisarFin}>
                      <SelectValue placeholder={inicio ? 'Seleccione la hora' : 'Primero elija el inicio'} />
                    </SelectTrigger>
                    <SelectContent>
                      {finNoDisponible && (
                        <SelectItem value={fin} disabled>
                          {fin}
                          {avisarFin && ' (no disponible)'}
                        </SelectItem>
                      )}
                      {ends.map((h) => (
                        <SelectItem key={h} value={h}>
                          {h} ({formatDuration(minutesBetween(inicio, h))})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {duracion !== null && !avisarFin && <FieldDescription>Duración: {formatDuration(duracion)}</FieldDescription>}
              {aviso && !fin && <FieldDescription>{aviso}</FieldDescription>}
              {avisarFin && !errors.hora_fin && (
                <FieldError>Ya no hay espacio hasta las {fin}. Elija otra hora de fin.</FieldError>
              )}
              <FieldError errors={[errors.hora_fin]} />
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
                    {formatDateLong(appointment.fecha)} · {appointment.hora_inicio}–{appointment.hora_fin}
                  </dd>
                  <dt>Ahora:</dt>
                  <dd className="font-medium text-foreground first-letter:uppercase">
                    {formatDateLong(pendingInput.fecha)} · {pendingInput.hora_inicio}–{pendingInput.hora_fin}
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
