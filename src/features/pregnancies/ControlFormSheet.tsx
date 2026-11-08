import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2Icon, SaveIcon } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { SheetFooter } from '@/components/ui/sheet'
import { ScheduleSheet } from '@/features/schedule/ScheduleSheet'
import { ApiError } from '@/lib/api'
import { formatDate } from '@/lib/dates'
import { applyApiErrors } from '@/lib/form-errors'
import type { PrenatalControl, PrenatalControlInput } from '@/types/pregnancy'
import { useCreateControl, useUpdateControl } from './api'
import { ControlFields } from './ControlFields'
import { controlSchema, controlToValues, emptyControlValues, hasControlData, toControlInput, type ControlValues } from './control-schema'

interface ControlFormSheetProps {
  open: boolean
  pregnancyId: number
  /** Control que se corrige. */
  control?: PrenatalControl
  /** Sin `control`: consulta a la que se vincula el control nuevo (toma su fecha). */
  consultation?: { id: number; fecha: string }
  onClose: () => void
}

/** Corregir un control, o registrar el control olvidado de una consulta. */
export function ControlFormSheet({ open, pregnancyId, control, consultation, onClose }: ControlFormSheetProps) {
  const create = useCreateControl(pregnancyId)
  const update = useUpdateControl(pregnancyId, control?.id ?? 0)
  const fecha = control?.fecha ?? consultation?.fecha
  return (
    <ScheduleSheet
      open={open}
      title={control ? 'Corregir control prenatal' : 'Registrar control prenatal'}
      description={
        control
          ? `Control del ${formatDate(control.fecha)} (semana ${control.semanas_gestacion}). La corrección queda en la auditoría.`
          : `Se vincula a la consulta del ${formatDate(fecha)} y toma su fecha.`
      }
      busy={create.isPending || update.isPending}
      onClose={onClose}
    >
      <ControlForm
        control={control}
        busy={create.isPending || update.isPending}
        onClose={onClose}
        save={(input) =>
          control ? update.mutateAsync(input) : create.mutateAsync({ ...input, consultation_id: consultation!.id })
        }
      />
    </ScheduleSheet>
  )
}

function ControlForm({
  control,
  busy,
  save,
  onClose,
}: {
  control?: PrenatalControl
  busy: boolean
  save: (input: PrenatalControlInput) => Promise<unknown>
  onClose: () => void
}) {
  const form = useForm<ControlValues>({
    resolver: zodResolver(controlSchema),
    defaultValues: control ? controlToValues(control) : emptyControlValues,
  })
  const [pending, setPending] = useState<PrenatalControlInput | null>(null)
  const [general, setGeneral] = useState<string | null>(null)

  const send = async (input: PrenatalControlInput) => {
    setGeneral(null)
    try {
      await save(input)
      toast.success(control ? 'Control corregido.' : 'Control prenatal registrado.')
      onClose()
    } catch (error) {
      if (applyApiErrors(error, form.setError) && error instanceof ApiError) {
        // Fecha fuera del embarazo o consulta ya vinculada: no tienen campo en este formulario.
        setGeneral(error.fieldError('fecha') ?? error.fieldError('consultation_id') ?? null)
      }
    }
  }

  const submit = form.handleSubmit(async (v) => {
    if (!hasControlData(v)) {
      setGeneral('Ingrese al menos un dato del control.')
      return
    }
    const input = toControlInput(v)
    if (control) setPending(input)
    else await send(input)
  })

  return (
    <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
      <div className="space-y-4 px-4">
        {general && (
          <Alert variant="destructive">
            <AlertDescription>{general}</AlertDescription>
          </Alert>
        )}
        <ControlFields form={form} prefix="" disabled={busy} />
      </div>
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
        title="¿Guardar la corrección del control?"
        description={control ? `Control del ${formatDate(control.fecha)}. El cambio queda en la auditoría.` : ''}
        confirmLabel="Guardar cambios"
        onConfirm={() => {
          if (pending) void send(pending).finally(() => setPending(null))
        }}
      />
    </form>
  )
}
