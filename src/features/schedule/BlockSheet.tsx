import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2Icon, SaveIcon } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SheetFooter } from '@/components/ui/sheet'
import { addMonths, parseISO } from 'date-fns'
import { toApiDate, todayApi } from '@/lib/dates'
import { applyApiErrors } from '@/lib/form-errors'
import { isNotFound } from '@/lib/not-found'
import type { ScheduleBlock, ScheduleBlockInput, TipoBloqueo } from '@/types/appointment'
import { previewBlockAppointments, useSaveScheduleBlock, useScheduleSettings } from './api'
import { type AffectedCita, normalizeTime, validateHours } from './schedule-utils'
import { ScheduleSheet } from './ScheduleSheet'
import { TimeField } from './TimeField'

/** Última fecha de fin de una ausencia que empieza en `inicio` (`yyyy-MM-dd`), igual que en la API. */
function maxAbsenceEnd(inicio: string, meses: number) {
  return toApiDate(addMonths(parseISO(inicio), meses))
}

const textoMeses = (meses: number) => (meses === 1 ? '1 mes' : `${meses} meses`)

/**
 * El mínimo de hoy solo aplica al crear, igual que en la API. `maxMeses`: tope de duración de las ausencias del
 * doctor (de `/schedule/settings`); `null` en los cierres.
 */
function blockSchema(mode: 'create' | 'edit', maxMeses: number | null) {
  return z
    .object({
      fecha_inicio: z.string(),
      fecha_fin: z.string(),
      duracion: z.enum(['dia', 'horas']),
      hora_inicio: z.string(),
      hora_fin: z.string(),
      motivo: z.string(),
    })
    .superRefine((values, ctx) => {
      const issue = (campo: string, message: string) => ctx.addIssue({ code: 'custom', path: [campo], message })
      if (!values.fecha_inicio) issue('fecha_inicio', 'Ingrese la fecha de inicio.')
      else if (mode === 'create' && values.fecha_inicio < todayApi()) {
        issue('fecha_inicio', 'No se pueden crear bloqueos en fechas pasadas.')
      }
      if (!values.fecha_fin) issue('fecha_fin', 'Ingrese la fecha de fin.')
      else if (values.fecha_inicio && values.fecha_fin < values.fecha_inicio) {
        issue('fecha_fin', 'La fecha de fin debe ser igual o posterior a la fecha de inicio.')
      } else if (maxMeses && values.fecha_inicio && values.fecha_fin > maxAbsenceEnd(values.fecha_inicio, maxMeses)) {
        issue('fecha_fin', `Un bloqueo no puede durar más de ${textoMeses(maxMeses)}.`)
      }
      const motivo = values.motivo.trim()
      if (!motivo) issue('motivo', 'Ingrese el motivo.')
      else if (motivo.length > 255) issue('motivo', 'Máximo 255 caracteres.')
      if (values.duracion === 'horas') validateHours(values.hora_inicio, values.hora_fin, ctx)
    })
}

type FormValues = z.infer<ReturnType<typeof blockSchema>>

interface BlockSheetProps {
  open: boolean
  /** Cierre del consultorio (admin, siempre días completos) o ausencia del doctor (por días u horas). */
  tipo: TipoBloqueo
  /** Bloqueo que se edita; sin él, se crea uno. */
  block?: ScheduleBlock
  onClose: () => void
  /** Recibe las citas afectadas, ya reducidas según el rol. */
  onSaved: (citas: AffectedCita[]) => void
}

const TITULOS: Record<TipoBloqueo, { nuevo: string; editar: string }> = {
  cierre_consultorio: { nuevo: 'Nuevo cierre del consultorio', editar: 'Editar cierre del consultorio' },
  ausencia_medico: { nuevo: 'Nuevo bloqueo de agenda', editar: 'Editar bloqueo de agenda' },
}

/** Crear o editar un cierre del consultorio (admin) o un bloqueo de agenda del doctor. */
export function BlockSheet({ open, tipo, block, onClose, onSaved }: BlockSheetProps) {
  const save = useSaveScheduleBlock()
  return (
    <ScheduleSheet
      open={open}
      title={block ? TITULOS[tipo].editar : TITULOS[tipo].nuevo}
      description={
        block?.estado === 'en_curso'
          ? 'Ya empezó: puede cambiar el fin y el motivo, pero no el inicio.'
          : 'Las citas ya agendadas dentro del bloqueo no se cancelan.'
      }
      busy={save.isPending}
      onClose={onClose}
    >
      <BlockForm tipo={tipo} block={block} save={save} onClose={onClose} onSaved={onSaved} />
    </ScheduleSheet>
  )
}

function BlockForm({
  tipo,
  block,
  save,
  onClose,
  onSaved,
}: Pick<BlockSheetProps, 'tipo' | 'block' | 'onClose' | 'onSaved'> & { save: ReturnType<typeof useSaveScheduleBlock> }) {
  const esCierre = tipo === 'cierre_consultorio'
  // En curso: el inicio (fecha, hora y tipo de duración) queda fijo; la API también lo rechaza.
  const enCurso = block?.estado === 'en_curso'
  const maxMeses = useScheduleSettings().data?.max_duracion_bloqueo_medico_meses ?? null
  const topeMeses = esCierre ? null : maxMeses
  const form = useForm<FormValues>({
    resolver: zodResolver(blockSchema(block ? 'edit' : 'create', topeMeses)),
    defaultValues: {
      fecha_inicio: block?.fecha_inicio ?? '',
      fecha_fin: block?.fecha_fin ?? '',
      duracion: block && !block.dia_completo ? 'horas' : 'dia',
      hora_inicio: block?.hora_inicio ?? '',
      hora_fin: block?.hora_fin ?? '',
      motivo: block?.motivo ?? '',
    },
  })
  /** Confirmación antes de guardar: al editar siempre; al crear, solo si hay citas dentro. */
  const [pending, setPending] = useState<{ input: ScheduleBlockInput; citas: number } | null>(null)
  const [revisando, setRevisando] = useState(false)
  const errors = form.formState.errors
  const porHoras = useWatch({ control: form.control, name: 'duracion' }) === 'horas'
  const fechaInicio = useWatch({ control: form.control, name: 'fecha_inicio' })
  const maxFin = topeMeses && /^\d{4}-\d{2}-\d{2}$/.test(fechaInicio) ? maxAbsenceEnd(fechaInicio, topeMeses) : undefined

  const send = async (input: ScheduleBlockInput) => {
    try {
      const saved = await save.mutateAsync({ id: block?.id, input })
      onClose()
      onSaved(saved.citas_afectadas)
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
    const input: ScheduleBlockInput = {
      fecha_inicio: values.fecha_inicio,
      fecha_fin: values.fecha_fin,
      motivo: values.motivo.trim(),
      ...(!esCierre && values.duracion === 'horas' && {
        hora_inicio: normalizeTime(values.hora_inicio),
        hora_fin: normalizeTime(values.hora_fin),
      }),
    }
    // Se avisa cuántas citas quedarían dentro antes de guardar; no se cancelan. Si no se pudo revisar, el
    // aviso de después de guardar (citas_afectadas) igual las muestra.
    setRevisando(true)
    const citas = await previewBlockAppointments(input).catch(() => 0)
    setRevisando(false)
    if (block || citas > 0) setPending({ input, citas })
    else await send(input)
  })

  return (
    <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
      <FieldGroup className="px-4">
        <Field data-invalid={!!errors.fecha_inicio}>
          <FieldLabel htmlFor="fecha_inicio">Fecha de inicio *</FieldLabel>
          <Input
            id="fecha_inicio"
            type="date"
            readOnly={enCurso}
            min={block ? undefined : todayApi()}
            aria-invalid={!!errors.fecha_inicio}
            {...form.register('fecha_inicio', {
              onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                // Al teclear, el navegador emite años a medio escribir (`0002-12-25`): esos no se copian.
                if (!form.getValues('fecha_fin') && event.target.value >= todayApi()) {
                  form.setValue('fecha_fin', event.target.value)
                }
              },
            })}
          />
          <FieldError errors={[errors.fecha_inicio]} />
        </Field>
        <Field data-invalid={!!errors.fecha_fin}>
          <FieldLabel htmlFor="fecha_fin">Fecha de fin *</FieldLabel>
          <Input
            id="fecha_fin"
            type="date"
            min={fechaInicio || undefined}
            max={maxFin}
            aria-invalid={!!errors.fecha_fin}
            {...form.register('fecha_fin')}
          />
          {topeMeses && <FieldDescription>Un bloqueo puede durar como máximo {textoMeses(topeMeses)}.</FieldDescription>}
          <FieldError errors={[errors.fecha_fin]} />
        </Field>
        {esCierre ? (
          <FieldDescription>Los cierres del consultorio son siempre por días completos.</FieldDescription>
        ) : (
        <Field>
          <FieldLabel htmlFor="duracion">Duración *</FieldLabel>
          <Controller
            control={form.control}
            name="duracion"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange} disabled={enCurso}>
                <SelectTrigger id="duracion" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="dia">Día completo</SelectItem>
                  <SelectItem value="horas">Por horas</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
          {porHoras && <FieldDescription>Las horas aplican a cada día del rango.</FieldDescription>}
        </Field>
        )}
        {!esCierre && porHoras && (
          <div className="grid grid-cols-2 gap-4">
            <TimeField form={form} name="hora_inicio" other="hora_fin" label="Inicio" readOnly={enCurso} />
            <TimeField form={form} name="hora_fin" other="hora_inicio" label="Fin" />
          </div>
        )}
        <Field data-invalid={!!errors.motivo}>
          <FieldLabel htmlFor="motivo">Motivo *</FieldLabel>
          <Input id="motivo" aria-invalid={!!errors.motivo} {...form.register('motivo')} />
          <FieldDescription>
            {esCierre ? 'Feriado, vacaciones, cierre por mantenimiento' : 'Vacaciones, congreso, salida personal'}
          </FieldDescription>
          <FieldError errors={[errors.motivo]} />
        </Field>
      </FieldGroup>
      <SheetFooter>
        <Button type="submit" disabled={save.isPending || revisando}>
          {save.isPending || revisando ? <Loader2Icon className="animate-spin" /> : <SaveIcon />}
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
        title={
          pending?.citas
            ? `Hay ${pending.citas === 1 ? '1 cita agendada' : `${pending.citas} citas agendadas`} en ese rango`
            : esCierre
              ? '¿Guardar los cambios del cierre?'
              : '¿Guardar los cambios del bloqueo?'
        }
        description={
          <span className="block">
            {pending?.citas
              ? 'No se cancelan: quedarán por reprogramar y verá cuáles son al guardar. ¿Desea continuar?'
              : 'Las citas ya agendadas dentro del bloqueo no se cancelan.'}
          </span>
        }
        confirmLabel={block ? 'Guardar cambios' : 'Continuar y guardar'}
        onConfirm={() => {
          if (pending) void send(pending.input).finally(() => setPending(null))
        }}
      />
    </form>
  )
}
