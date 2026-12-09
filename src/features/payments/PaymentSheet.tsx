import { zodResolver } from '@hookform/resolvers/zod'
import { BanknoteIcon, LandmarkIcon, Loader2Icon, SaveIcon } from 'lucide-react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SheetFooter } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { PatientPicker } from '@/features/appointments/PatientPicker'
import { ScheduleSheet } from '@/features/schedule/ScheduleSheet'
import { formatDate } from '@/lib/dates'
import { applyApiErrors } from '@/lib/form-errors'
import { formatMoney, parseMoney, toMoneyInput } from '@/lib/money'
import { cn } from '@/lib/utils'
import { METODO_PAGO_LABELS, type MetodoPago } from '@/types/payment'
import { useAttendedAppointments, useCreatePayment, useServices } from './api'
import { openReceipt } from './receipt'

const SIN_CITA = 'ninguna'

const schema = z
  .object({
    patient_id: z.number().nullable().refine((id) => id !== null, 'Seleccione el paciente.'),
    appointment_id: z.string(),
    service_id: z.string().min(1, 'Seleccione el servicio.'),
    monto: z.string().refine((text) => (parseMoney(text) ?? 0) > 0, 'Ingrese un monto mayor que cero (máx. 2 decimales).'),
    metodo_pago: z.enum(['efectivo', 'transferencia']),
    referencia: z.string().trim().max(50, 'Use máximo 50 caracteres.'),
    banco: z.string().trim().max(60, 'Use máximo 60 caracteres.'),
    observaciones: z.string().trim().max(1000, 'Use máximo 1000 caracteres.'),
  })
  .superRefine((values, ctx) => {
    if (values.metodo_pago === 'transferencia' && !values.referencia) {
      ctx.addIssue({ code: 'custom', path: ['referencia'], message: 'Ingrese el número de comprobante de la transferencia.' })
    }
  })

type FormInput = z.input<typeof schema>
type FormValues = z.output<typeof schema>

/** Datos con los que se abre el formulario (p. ej. desde una cita atendida de la agenda). */
export interface PaymentDefaults {
  patientId?: number
  appointmentId?: number
}

interface PaymentSheetProps {
  open: boolean
  defaults?: PaymentDefaults
  onClose: () => void
}

/** Registrar un cobro (solo secretaria). */
export function PaymentSheet({ open, defaults, onClose }: PaymentSheetProps) {
  const create = useCreatePayment()
  return (
    <ScheduleSheet
      open={open}
      title="Registrar pago"
      description="El efectivo queda pagado al guardar; la transferencia, pendiente hasta confirmar que llegó."
      busy={create.isPending}
      onClose={onClose}
    >
      <PaymentForm defaults={defaults} create={create} onClose={onClose} />
    </ScheduleSheet>
  )
}

function PaymentForm({
  defaults,
  create,
  onClose,
}: Pick<PaymentSheetProps, 'defaults' | 'onClose'> & { create: ReturnType<typeof useCreatePayment> }) {
  const services = useServices()
  const form = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      patient_id: defaults?.patientId ?? null,
      appointment_id: defaults?.appointmentId ? String(defaults.appointmentId) : SIN_CITA,
      service_id: '',
      monto: '',
      metodo_pago: 'efectivo',
      referencia: '',
      banco: '',
      observaciones: '',
    },
  })
  const errors = form.formState.errors
  const [patientId, metodo] = useWatch({ control: form.control, name: ['patient_id', 'metodo_pago'] })
  const attended = useAttendedAppointments(patientId)

  const submit = form.handleSubmit(async (values) => {
    const monto = parseMoney(values.monto)!
    const precio = services.data?.find((s) => String(s.id) === values.service_id)?.precio
    if (precio !== undefined && monto > precio) {
      form.setError('monto', {
        type: 'max',
        message: `No puede superar el precio del servicio (${formatMoney(precio)}). Para un descuento, ingrese un monto menor.`,
      })
      return
    }

    try {
      const payment = await create.mutateAsync({
        patient_id: values.patient_id,
        service_id: Number(values.service_id),
        monto,
        metodo_pago: values.metodo_pago,
        referencia: values.metodo_pago === 'transferencia' ? values.referencia : null,
        banco: values.metodo_pago === 'transferencia' ? values.banco || null : null,
        appointment_id: values.appointment_id === SIN_CITA ? null : Number(values.appointment_id),
        observaciones: values.observaciones || null,
      })
      toast.success(
        payment.estado === 'pendiente'
          ? `Recibo ${payment.numero_recibo}: transferencia pendiente de confirmar.`
          : `Recibo ${payment.numero_recibo} registrado.`,
        { action: { label: 'Ver recibo', onClick: () => void openReceipt(payment.id) } },
      )
      onClose()
    } catch (error) {
      applyApiErrors(error, form.setError)
    }
  })

  return (
    <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
      <FieldGroup className="px-4">
        <Field data-invalid={!!errors.patient_id}>
          <FieldLabel htmlFor="patient_id">Paciente *</FieldLabel>
          <Controller
            control={form.control}
            name="patient_id"
            render={({ field }) => (
              <PatientPicker
                id="patient_id"
                value={field.value}
                invalid={!!errors.patient_id}
                onChange={(patient) => {
                  field.onChange(patient?.id ?? null)
                  form.setValue('appointment_id', SIN_CITA)
                }}
              />
            )}
          />
          <FieldError errors={[errors.patient_id]} />
        </Field>

        <Field data-invalid={!!errors.appointment_id}>
          <FieldLabel htmlFor="appointment_id">Cita atendida</FieldLabel>
          <Controller
            control={form.control}
            name="appointment_id"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange} disabled={!patientId}>
                <SelectTrigger id="appointment_id" className="w-full" aria-invalid={!!errors.appointment_id}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_CITA}>Sin vincular</SelectItem>
                  {/* La cita elegida en la agenda se mantiene aunque no esté entre las últimas cinco. */}
                  {field.value !== SIN_CITA && !attended.data?.some((c) => String(c.id) === field.value) && (
                    <SelectItem value={field.value}>Cita seleccionada en la agenda</SelectItem>
                  )}
                  {attended.data?.map((cita) => (
                    <SelectItem key={cita.id} value={String(cita.id)}>
                      {formatDate(cita.fecha)} {cita.hora_inicio}
                      {cita.consultation_type ? ` · ${cita.consultation_type.nombre}` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <FieldDescription>Vincúlela para que el médico vea la consulta como pagada.</FieldDescription>
          <FieldError errors={[errors.appointment_id]} />
        </Field>

        <Field data-invalid={!!errors.service_id}>
          <FieldLabel htmlFor="service_id">Servicio *</FieldLabel>
          <Controller
            control={form.control}
            name="service_id"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value)
                  const service = services.data?.find((s) => String(s.id) === value)
                  if (service) form.setValue('monto', toMoneyInput(service.precio), { shouldValidate: true })
                }}
              >
                <SelectTrigger id="service_id" className="w-full" aria-invalid={!!errors.service_id}>
                  <SelectValue placeholder={services.isLoading ? 'Cargando servicios…' : 'Seleccione el servicio'} />
                </SelectTrigger>
                <SelectContent>
                  {services.data?.map((service) => (
                    <SelectItem key={service.id} value={String(service.id)}>
                      {service.nombre} · {formatMoney(service.precio)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <FieldError errors={[errors.service_id]} />
        </Field>

        <Field data-invalid={!!errors.monto}>
          <FieldLabel htmlFor="monto">Monto (USD) *</FieldLabel>
          <Input
            id="monto"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00"
            className="tabular-nums"
            aria-invalid={!!errors.monto}
            {...form.register('monto')}
          />
          <FieldDescription>Se llena con el precio del servicio; puede cambiarlo para un descuento.</FieldDescription>
          <FieldError errors={[errors.monto]} />
        </Field>

        <Field>
          <FieldLabel id="metodo_pago_label">Forma de pago *</FieldLabel>
          <Controller
            control={form.control}
            name="metodo_pago"
            render={({ field }) => (
              <div role="radiogroup" aria-labelledby="metodo_pago_label" className="grid grid-cols-2 gap-2">
                {(['efectivo', 'transferencia'] as MetodoPago[]).map((value) => {
                  const Icon = value === 'efectivo' ? BanknoteIcon : LandmarkIcon
                  const selected = field.value === value
                  return (
                    <Button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      variant="outline"
                      className={cn(selected && 'border-primary bg-primary/10 text-primary hover:bg-primary/15')}
                      onClick={() => field.onChange(value)}
                    >
                      <Icon />
                      {METODO_PAGO_LABELS[value]}
                    </Button>
                  )
                })}
              </div>
            )}
          />
        </Field>

        {metodo === 'transferencia' && (
          <>
            <Field data-invalid={!!errors.referencia}>
              <FieldLabel htmlFor="referencia">N.º de comprobante *</FieldLabel>
              <Input id="referencia" autoComplete="off" aria-invalid={!!errors.referencia} {...form.register('referencia')} />
              <FieldError errors={[errors.referencia]} />
            </Field>
            <Field data-invalid={!!errors.banco}>
              <FieldLabel htmlFor="banco">Banco</FieldLabel>
              <Input id="banco" autoComplete="off" placeholder="Ej.: Banco Pichincha" aria-invalid={!!errors.banco} {...form.register('banco')} />
              <FieldError errors={[errors.banco]} />
            </Field>
          </>
        )}

        <Field data-invalid={!!errors.observaciones}>
          <FieldLabel htmlFor="observaciones">Observaciones</FieldLabel>
          <Textarea id="observaciones" aria-invalid={!!errors.observaciones} {...form.register('observaciones')} />
          <FieldError errors={[errors.observaciones]} />
        </Field>
      </FieldGroup>
      <SheetFooter>
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? <Loader2Icon className="animate-spin" /> : <SaveIcon />}
          Registrar pago
        </Button>
        <Button type="button" variant="outline" disabled={create.isPending} onClick={onClose}>
          Cancelar
        </Button>
      </SheetFooter>
    </form>
  )
}
