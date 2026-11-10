import { zodResolver } from '@hookform/resolvers/zod'
import { addDays, format, parseISO } from 'date-fns'
import { FlagIcon, Loader2Icon, SaveIcon } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SheetFooter } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { ScheduleSheet } from '@/features/schedule/ScheduleSheet'
import { ApiError } from '@/lib/api'
import { formatDate, todayApi } from '@/lib/dates'
import { applyApiErrors } from '@/lib/form-errors'
import {
  ESTADO_EMBARAZO_LABELS,
  RIESGO_LABELS,
  type Pregnancy,
  type PregnancyInput,
  type PregnancyRisk,
  type PregnancyStatus,
} from '@/types/pregnancy'
import { useCreatePregnancy, useUpdatePregnancy } from './api'
import { ClosureFields } from './ClosureFields'
import { addClosureIssues, closureShape, emptyClosureValues, toOptionalClosure } from './closure'

/** Los datos de cierre solo cuentan en un embarazo `finalizado`, y ahí son opcionales (antecedente o corrección). */
const schema = z
  .object({
    fum: z.string().min(1, 'Ingrese la FUM.'),
    estado: z.enum(['en_curso', 'finalizado']),
    riesgo: z.enum(['bajo', 'alto']),
    observaciones: z.string().trim().max(5000, 'Máximo 5000 caracteres.'),
    ...closureShape,
  })
  .superRefine((v, zctx) => {
    if (v.estado === 'finalizado') addClosureIssues(v, { fum: v.fum, hoy: todayApi(), requerido: false }, zctx)
  })

type FormValues = z.infer<typeof schema>

/** FPP por la regla de Naegele (FUM + 280 días), solo como vista previa: el servidor la calcula. */
const fppPreview = (fum: string) => (fum ? format(addDays(parseISO(fum), 280), 'yyyy-MM-dd') : '')

interface PregnancyFormSheetProps {
  open: boolean
  patientId: number
  patientName: string
  /** Embarazo que se corrige; sin él, se registra uno nuevo. */
  pregnancy?: Pregnancy
  /** Al registrar: hay un embarazo en curso, así que el nuevo solo puede ser uno anterior (finalizado). */
  hasOngoing?: boolean
  onClose: () => void
  /** Registrar falló porque ya hay un embarazo en curso (otra pestaña o equipo): ir a cerrarlo. */
  onGoToOngoing?: () => void
}

/** Registrar o corregir un embarazo (solo médico). */
export function PregnancyFormSheet({ open, onClose, pregnancy, ...props }: PregnancyFormSheetProps) {
  const create = useCreatePregnancy()
  const update = useUpdatePregnancy(pregnancy?.id ?? 0)
  const busy = create.isPending || update.isPending
  return (
    <ScheduleSheet
      open={open}
      title={pregnancy ? 'Corregir embarazo' : 'Registrar embarazo'}
      description={
        pregnancy
          ? 'Cambiar la FUM recalcula la FPP y las semanas de todos los controles. La corrección queda en la auditoría.'
          : 'La FPP y las semanas de gestación se calculan a partir de la FUM.'
      }
      busy={busy}
      onClose={onClose}
    >
      <PregnancyForm {...props} pregnancy={pregnancy} onClose={onClose} create={create} update={update} />
    </ScheduleSheet>
  )
}

function PregnancyForm({
  patientId,
  patientName,
  pregnancy,
  hasOngoing = false,
  onClose,
  onGoToOngoing,
  create,
  update,
}: Omit<PregnancyFormSheetProps, 'open'> & {
  create: ReturnType<typeof useCreatePregnancy>
  update: ReturnType<typeof useUpdatePregnancy>
}) {
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fum: pregnancy?.fum ?? '',
      estado: pregnancy?.estado ?? (hasOngoing ? 'finalizado' : 'en_curso'),
      riesgo: pregnancy?.riesgo ?? 'bajo',
      observaciones: pregnancy?.observaciones ?? '',
      motivo_cierre: pregnancy?.motivo_cierre ?? emptyClosureValues.motivo_cierre,
      fecha_cierre: pregnancy?.fecha_cierre ?? '',
      observaciones_cierre: pregnancy?.observaciones_cierre ?? '',
    },
  })
  const [pending, setPending] = useState<Partial<PregnancyInput> | null>(null)
  /** 422 «La paciente ya tiene un embarazo en curso…» (con FUM y semanas del otro). */
  const [enCurso, setEnCurso] = useState<string | null>(null)
  const errors = form.formState.errors
  const fum = useWatch({ control: form.control, name: 'fum' })
  const estado = useWatch({ control: form.control, name: 'estado' })
  const busy = create.isPending || update.isPending

  const send = async (input: Partial<PregnancyInput>) => {
    setEnCurso(null)
    try {
      if (pregnancy) await update.mutateAsync(input)
      else await create.mutateAsync({ ...(input as PregnancyInput), patient_id: patientId })
      toast.success(pregnancy ? 'Embarazo corregido.' : 'Embarazo registrado.')
      onClose()
    } catch (error) {
      // `patient_id` (ya hay uno en curso) no tiene campo propio: aviso con acceso para cerrarlo.
      if (applyApiErrors(error, form.setError) && error instanceof ApiError) setEnCurso(error.fieldError('patient_id') ?? null)
    }
  }

  const submit = form.handleSubmit(async (v) => {
    if (v.fum > todayApi()) {
      form.setError('fum', { message: 'La FUM no puede ser futura.' })
      return
    }
    const base = { fum: v.fum, riesgo: v.riesgo, observaciones: v.observaciones.trim() || null }
    const cierre = v.estado === 'finalizado' ? toOptionalClosure(v) : {}
    // Al corregir no se cambia el estado: se cierra con «Cerrar embarazo» y se reabre con «Reabrir».
    if (pregnancy) setPending({ ...base, ...cierre })
    else await send({ ...base, estado: v.estado, ...cierre })
  })

  const select = <K extends 'estado' | 'riesgo'>(
    name: K,
    label: string,
    labels: Record<K extends 'estado' ? PregnancyStatus : PregnancyRisk, string>,
    disabled = false,
  ) => (
    <Field data-invalid={!!errors[name]}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
            <SelectTrigger id={name} className="w-full" aria-invalid={!!errors[name]}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(labels).map(([value, text]) => (
                <SelectItem key={value} value={value}>
                  {text as string}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
      <FieldError errors={[errors[name]]} />
    </Field>
  )

  return (
    <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
      <FieldGroup className="px-4">
        {enCurso && (
          <Alert variant="destructive">
            <AlertTitle>No se registró el embarazo</AlertTitle>
            <AlertDescription>
              <p>{enCurso}</p>
              {onGoToOngoing && (
                <Button type="button" variant="outline" size="sm" className="mt-2" onClick={onGoToOngoing}>
                  <FlagIcon />
                  Cerrar el embarazo en curso
                </Button>
              )}
            </AlertDescription>
          </Alert>
        )}
        <Field data-invalid={!!errors.fum}>
          <FieldLabel htmlFor="fum">FUM (fecha de última menstruación) *</FieldLabel>
          <Input id="fum" type="date" max={todayApi()} aria-invalid={!!errors.fum} {...form.register('fum')} />
          <FieldDescription>{fum ? `FPP estimada: ${formatDate(fppPreview(fum))}` : 'No puede ser futura.'}</FieldDescription>
          <FieldError errors={[errors.fum]} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          {pregnancy ? (
            <Field>
              <FieldLabel>Estado</FieldLabel>
              <p className="py-1.5 text-sm">{ESTADO_EMBARAZO_LABELS[pregnancy.estado]}</p>
            </Field>
          ) : (
            select('estado', 'Estado', ESTADO_EMBARAZO_LABELS, hasOngoing)
          )}
          {select('riesgo', 'Riesgo', RIESGO_LABELS)}
        </div>
        {!pregnancy && hasOngoing && (
          <p className="text-sm text-muted-foreground">
            La paciente ya tiene un embarazo en curso: solo se puede registrar un embarazo anterior.
          </p>
        )}
        <Field data-invalid={!!errors.observaciones}>
          <FieldLabel htmlFor="observaciones">Observaciones</FieldLabel>
          <Textarea id="observaciones" rows={3} maxLength={5000} {...form.register('observaciones')} />
          <FieldError errors={[errors.observaciones]} />
        </Field>
        {estado === 'finalizado' && (
          <>
            <p className="text-sm font-medium">
              Cierre del embarazo <span className="font-normal text-muted-foreground">(opcional)</span>
            </p>
            <ClosureFields form={form} requerido={false} disabled={busy} />
          </>
        )}
      </FieldGroup>
      <SheetFooter>
        <Button type="submit" disabled={busy}>
          {busy ? <Loader2Icon className="animate-spin" /> : <SaveIcon />}
          Guardar
        </Button>
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
          Cancelar
        </Button>
      </SheetFooter>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(next) => !next && setPending(null)}
        pending={busy}
        title="¿Guardar la corrección del embarazo?"
        description={`Embarazo de ${patientName}. El cambio queda registrado en la auditoría.`}
        confirmLabel="Guardar cambios"
        onConfirm={() => {
          if (pending) void send(pending).finally(() => setPending(null))
        }}
      />
    </form>
  )
}
