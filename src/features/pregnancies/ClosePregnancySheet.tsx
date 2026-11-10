import { zodResolver } from '@hookform/resolvers/zod'
import { FlagIcon, Loader2Icon } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { SheetFooter } from '@/components/ui/sheet'
import { ScheduleSheet } from '@/features/schedule/ScheduleSheet'
import { ApiError } from '@/lib/api'
import { formatDate, todayApi } from '@/lib/dates'
import { applyApiErrors } from '@/lib/form-errors'
import type { Pregnancy } from '@/types/pregnancy'
import { useClosePregnancy, usePregnancyControls } from './api'
import { ClosureFields } from './ClosureFields'
import { closeSchema, emptyClosureValues, toClosureInput, type ClosureValues } from './closure'

interface ClosePregnancySheetProps {
  /** Embarazo en curso que se cierra; `null` = panel cerrado. */
  pregnancy: Pregnancy | null
  patientName: string
  onClose: () => void
}

/** «Cerrar embarazo»: motivo, fecha y observaciones (`POST /pregnancies/{id}/close`). */
export function ClosePregnancySheet({ pregnancy, patientName, onClose }: ClosePregnancySheetProps) {
  const close = useClosePregnancy(pregnancy?.id ?? 0)
  return (
    <ScheduleSheet
      open={pregnancy !== null}
      title="Cerrar embarazo"
      description={
        pregnancy
          ? `Embarazo de ${patientName} (FUM ${formatDate(pregnancy.fum)}). Pasará a «Embarazos anteriores» y no admitirá controles nuevos; se puede reabrir si fue un error.`
          : ''
      }
      busy={close.isPending}
      onClose={onClose}
    >
      {pregnancy && <CloseForm pregnancy={pregnancy} close={close} onClose={onClose} />}
    </ScheduleSheet>
  )
}

function CloseForm({
  pregnancy: p,
  close,
  onClose,
}: {
  pregnancy: Pregnancy
  close: ReturnType<typeof useClosePregnancy>
  onClose: () => void
}) {
  const controls = usePregnancyControls(p.id)
  const ultimoControl = controls.data?.at(-1)?.fecha ?? null
  const form = useForm<ClosureValues>({
    resolver: zodResolver(closeSchema({ fum: p.fum, ultimoControl }, todayApi())),
    defaultValues: { ...emptyClosureValues, fecha_cierre: todayApi() },
  })
  const [general, setGeneral] = useState<string | null>(null)

  const submit = form.handleSubmit(async (v) => {
    setGeneral(null)
    try {
      await close.mutateAsync(toClosureInput(v))
      toast.success('Embarazo cerrado.')
      onClose()
    } catch (error) {
      // 422 campo por campo; `estado` (ya estaba cerrado) no tiene campo: va arriba.
      if (applyApiErrors(error, form.setError) && error instanceof ApiError) setGeneral(error.fieldError('estado') ?? null)
    }
  })

  return (
    <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
      <FieldGroup className="px-4">
        {general && (
          <Alert variant="destructive">
            <AlertDescription>{general}</AlertDescription>
          </Alert>
        )}
        <ClosureFields form={form} requerido ultimoControl={ultimoControl} sugerirFecha disabled={close.isPending} />
      </FieldGroup>
      <SheetFooter>
        <Button type="submit" disabled={close.isPending}>
          {close.isPending ? <Loader2Icon className="animate-spin" /> : <FlagIcon />}
          Cerrar embarazo
        </Button>
        <Button type="button" variant="outline" disabled={close.isPending} onClick={onClose}>
          Cancelar
        </Button>
      </SheetFooter>
    </form>
  )
}
