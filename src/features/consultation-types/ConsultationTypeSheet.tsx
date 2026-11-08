import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2Icon, SaveIcon } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SheetFooter } from '@/components/ui/sheet'
import { ScheduleSheet } from '@/features/schedule/ScheduleSheet'
import { formatDuration } from '@/lib/dates'
import { applyApiErrors } from '@/lib/form-errors'
import type { ConsultationType, ConsultationTypeInput } from '@/types/consultation-type'
import { useSaveConsultationType } from './api'

/** Duraciones sugeridas: de 15 min a 4 h, cada 15 min. */
const DURACIONES = Array.from({ length: 16 }, (_, i) => (i + 1) * 15)
const SIN_DURACION = 'ninguna'

const schema = z.object({
  nombre: z.string().trim().min(1, 'Ingrese el nombre.').max(100, 'Use máximo 100 caracteres.'),
  duracion_minutos: z.string(),
})

type FormValues = z.infer<typeof schema>

interface ConsultationTypeSheetProps {
  open: boolean
  /** Tipo que se edita; sin él, se crea uno. */
  type?: ConsultationType
  onClose: () => void
}

/** Crear o editar un tipo de consulta (solo admin). */
export function ConsultationTypeSheet({ open, type, onClose }: ConsultationTypeSheetProps) {
  const save = useSaveConsultationType()
  return (
    <ScheduleSheet
      open={open}
      title={type ? 'Editar tipo de consulta' : 'Nuevo tipo de consulta'}
      description="La duración sugerida rellena la hora de fin al agendar; la secretaria puede cambiarla."
      busy={save.isPending}
      onClose={onClose}
    >
      <TypeForm type={type} save={save} onClose={onClose} />
    </ScheduleSheet>
  )
}

function TypeForm({
  type,
  save,
  onClose,
}: Pick<ConsultationTypeSheetProps, 'type' | 'onClose'> & { save: ReturnType<typeof useSaveConsultationType> }) {
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      nombre: type?.nombre ?? '',
      duracion_minutos: type?.duracion_minutos ? String(type.duracion_minutos) : SIN_DURACION,
    },
  })
  const [pending, setPending] = useState<ConsultationTypeInput | null>(null)
  const errors = form.formState.errors

  const send = async (input: ConsultationTypeInput) => {
    try {
      await save.mutateAsync({ id: type?.id, input })
      toast.success(type ? 'Tipo de consulta actualizado.' : 'Tipo de consulta creado.')
      onClose()
    } catch (error) {
      applyApiErrors(error, form.setError)
    }
  }

  const submit = form.handleSubmit(async (values) => {
    const input = {
      nombre: values.nombre.trim(),
      duracion_minutos: values.duracion_minutos === SIN_DURACION ? null : Number(values.duracion_minutos),
    }
    if (type) setPending(input)
    else await send(input)
  })

  return (
    <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
      <FieldGroup className="px-4">
        <Field data-invalid={!!errors.nombre}>
          <FieldLabel htmlFor="nombre">Nombre *</FieldLabel>
          <Input id="nombre" autoComplete="off" aria-invalid={!!errors.nombre} {...form.register('nombre')} />
          <FieldError errors={[errors.nombre]} />
        </Field>
        <Field data-invalid={!!errors.duracion_minutos}>
          <FieldLabel htmlFor="duracion_minutos">Duración sugerida</FieldLabel>
          <Controller
            control={form.control}
            name="duracion_minutos"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="duracion_minutos" className="w-full" aria-invalid={!!errors.duracion_minutos}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_DURACION}>Sin duración sugerida</SelectItem>
                  {DURACIONES.map((min) => (
                    <SelectItem key={min} value={String(min)}>
                      {formatDuration(min)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <FieldDescription>Sin duración, la cita dura 30 min por defecto.</FieldDescription>
          <FieldError errors={[errors.duracion_minutos]} />
        </Field>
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
        title="¿Guardar los cambios del tipo de consulta?"
        description="Las citas ya agendadas conservan su hora de fin."
        confirmLabel="Guardar cambios"
        onConfirm={() => {
          if (pending) void send(pending).finally(() => setPending(null))
        }}
      />
    </form>
  )
}
