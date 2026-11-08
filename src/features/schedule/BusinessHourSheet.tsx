import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2Icon, SaveIcon } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SheetFooter } from '@/components/ui/sheet'
import { applyApiErrors } from '@/lib/form-errors'
import { isNotFound } from '@/lib/not-found'
import type { BusinessHour, BusinessHourInput } from '@/types/appointment'
import { useBusinessHours, useSaveBusinessHour, useScheduleSettings } from './api'
import {
  type AffectedCita,
  AVISO_TURNO,
  DIAS_SEMANA,
  MAX_TURNOS_POR_DIA,
  normalizeTime,
  overlappingShift,
  TIME_24H,
  validateHours,
} from './schedule-utils'
import { ScheduleSheet } from './ScheduleSheet'
import { TimeField } from './TimeField'

const DIA_NOMBRE = Object.fromEntries(DIAS_SEMANA.map(({ value, label }) => [value, label.toLowerCase()]))

/** Además del formato y del orden, revisa los cruces con los turnos ya cargados (el backend vuelve a validarlo). */
function buildSchema(hours: BusinessHour[], maxTurnos: number, editingId?: number) {
  return z
    .object({ dia_semana: z.number(), hora_inicio: z.string(), hora_fin: z.string() })
    .superRefine((values, ctx) => {
      validateHours(values.hora_inicio, values.hora_fin, ctx)
      const inicio = normalizeTime(values.hora_inicio)
      const fin = normalizeTime(values.hora_fin)
      if (!TIME_24H.test(inicio) || !TIME_24H.test(fin) || inicio >= fin) return
      const otros = hours.filter((h) => h.dia_semana === values.dia_semana && h.id !== editingId)
      if (otros.length >= maxTurnos) {
        ctx.addIssue({
          code: 'custom',
          path: ['dia_semana'],
          message: `El ${DIA_NOMBRE[values.dia_semana]} ya tiene ${maxTurnos} turnos de atención.`,
        })
        return
      }
      const cruce = overlappingShift(hours, values.dia_semana, inicio, fin, editingId)
      if (cruce) {
        ctx.addIssue({
          code: 'custom',
          path: ['hora_inicio'],
          message: `El turno se cruza con el de ${cruce.hora_inicio} a ${cruce.hora_fin} del ${DIA_NOMBRE[cruce.dia_semana]}.`,
        })
      }
    })
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>

interface BusinessHourSheetProps {
  open: boolean
  /** Turno que se edita; sin él, se crea uno. */
  hour?: BusinessHour
  defaultDay?: number
  onClose: () => void
  /** Solo al editar puede haber citas afectadas; se reciben ya reducidas según el rol. */
  onSaved: (citas: AffectedCita[]) => void
}

/** Crear o editar un turno de atención. */
export function BusinessHourSheet({ open, hour, defaultDay, onClose, onSaved }: BusinessHourSheetProps) {
  const save = useSaveBusinessHour()
  const maxTurnos = useScheduleSettings().data?.max_turnos_por_dia ?? MAX_TURNOS_POR_DIA
  return (
    <ScheduleSheet
      open={open}
      title={hour ? 'Editar turno' : 'Agregar turno'}
      description={`Cada día admite hasta ${maxTurnos} turnos, sin cruces. Horas en formato de 24 h.`}
      busy={save.isPending}
      onClose={onClose}
    >
      <HourForm hour={hour} defaultDay={defaultDay} save={save} onClose={onClose} onSaved={onSaved} />
    </ScheduleSheet>
  )
}

function HourForm({
  hour,
  defaultDay,
  save,
  onClose,
  onSaved,
}: Pick<BusinessHourSheetProps, 'hour' | 'defaultDay' | 'onClose' | 'onSaved'> & { save: ReturnType<typeof useSaveBusinessHour> }) {
  const { data: hours = [] } = useBusinessHours()
  const maxTurnos = useScheduleSettings().data?.max_turnos_por_dia ?? MAX_TURNOS_POR_DIA
  const form = useForm<FormValues>({
    resolver: zodResolver(buildSchema(hours, maxTurnos, hour?.id)),
    defaultValues: {
      dia_semana: hour?.dia_semana ?? defaultDay ?? 1,
      hora_inicio: hour?.hora_inicio ?? '',
      hora_fin: hour?.hora_fin ?? '',
    },
  })
  const [pending, setPending] = useState<BusinessHourInput | null>(null)
  const errors = form.formState.errors

  const send = async (input: BusinessHourInput) => {
    try {
      const { citas_afectadas: citas } = await save.mutateAsync({ id: hour?.id, input })
      if (citas.length === 0) toast.success(hour ? 'Turno actualizado.' : 'Turno agregado.')
      onClose()
      onSaved(citas)
    } catch (error) {
      // 404: ya se avisó y se refrescó la lista. El registro no existe, así que no hay nada que conservar.
      if (isNotFound(error)) {
        onClose()
        return
      }
      // 422: bajo cada campo. Los demás ya los avisa el toast global; el panel conserva lo escrito.
      applyApiErrors(error, form.setError)
    }
  }

  const submit = form.handleSubmit(async (values) => {
    const input = {
      dia_semana: values.dia_semana,
      hora_inicio: normalizeTime(values.hora_inicio),
      hora_fin: normalizeTime(values.hora_fin),
    }
    if (hour) setPending(input)
    else await send(input)
  })

  return (
    <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
      <FieldGroup className="px-4">
        <Field data-invalid={!!errors.dia_semana}>
          <FieldLabel htmlFor="dia_semana">Día *</FieldLabel>
          <Controller
            control={form.control}
            name="dia_semana"
            render={({ field }) => (
              <Select value={String(field.value)} onValueChange={(value) => field.onChange(Number(value))}>
                <SelectTrigger id="dia_semana" className="w-full" aria-invalid={!!errors.dia_semana}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DIAS_SEMANA.map(({ value, label }) => (
                    <SelectItem key={value} value={String(value)}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <FieldError errors={[errors.dia_semana]} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <TimeField form={form} name="hora_inicio" other="hora_fin" label="Inicio" />
          <TimeField form={form} name="hora_fin" other="hora_inicio" label="Fin" />
        </div>
      </FieldGroup>
      <SheetFooter>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? <Loader2Icon className="animate-spin" /> : <SaveIcon />}
          Guardar
        </Button>
        <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>
          Cancelar
        </Button>
      </SheetFooter>
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(next) => !next && setPending(null)}
        pending={save.isPending}
        title="¿Guardar los cambios del turno?"
        description={<span className="block">{AVISO_TURNO}</span>}
        confirmLabel="Guardar cambios"
        onConfirm={() => {
          if (pending) void send(pending).finally(() => setPending(null))
        }}
      />
    </form>
  )
}
