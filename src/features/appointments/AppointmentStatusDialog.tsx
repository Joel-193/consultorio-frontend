import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { formatDateLong } from '@/lib/dates'
import { isNotFound } from '@/lib/not-found'
import type { Appointment } from '@/types/appointment'
import { useChangeAppointmentStatus } from './api'
import { ACCIONES, type NuevoEstado } from './status-actions'

interface AppointmentStatusDialogProps {
  appointment: Appointment
  /** Estado que se va a confirmar; null = cerrado. */
  estado: NuevoEstado | null
  onClose: () => void
  /** La cita ya no existe: quien abrió el diálogo cierra también su panel. */
  onNotFound?: () => void
}

/** Confirmación para cambiar el estado de una cita, con observaciones opcionales. */
export function AppointmentStatusDialog({ appointment: cita, estado, onClose, onNotFound }: AppointmentStatusDialogProps) {
  const changeStatus = useChangeAppointmentStatus()
  const [observaciones, setObservaciones] = useState(cita.observaciones ?? '')
  const [error, setError] = useState<string>()

  // Cada vez que se abre, parte de las observaciones actuales y sin errores.
  const [abierto, setAbierto] = useState(estado)
  if (estado !== abierto) {
    setAbierto(estado)
    if (estado) {
      setObservaciones(cita.observaciones ?? '')
      setError(undefined)
    }
  }

  const confirm = async () => {
    if (!estado) return
    try {
      await changeStatus.mutateAsync({
        id: cita.id,
        input: { estado, observaciones: observaciones.trim() || null },
      })
      toast.success(ACCIONES[estado].done)
      onClose()
    } catch (e) {
      if (e instanceof ApiError && e.isValidation) {
        setError(e.fieldError('estado') ?? e.fieldError('observaciones') ?? e.message)
      } else {
        onClose()
        if (isNotFound(e)) onNotFound?.()
      }
    }
  }

  return (
    <ConfirmDialog
      open={estado !== null}
      onOpenChange={(next) => !next && onClose()}
      pending={changeStatus.isPending}
      onConfirm={() => void confirm()}
      tone={estado === 'cancelada' ? 'destructive' : 'default'}
      confirmLabel={estado ? ACCIONES[estado].label : ''}
      cancelLabel="Volver"
      title={estado ? ACCIONES[estado].title : ''}
      description={
        <>
          <p>
            Cita de <strong className="text-foreground">{cita.patient.nombre_completo}</strong> del{' '}
            {formatDateLong(cita.fecha)} de {cita.hora_inicio} a {cita.hora_fin}.
            {estado === 'cancelada' && ' La cita no se borra: queda registrada como cancelada y libera el horario.'}
          </p>
          <Field data-invalid={!!error} className="text-left">
            <FieldLabel htmlFor="observaciones-estado">Observaciones (opcional)</FieldLabel>
            <Textarea
              id="observaciones-estado"
              value={observaciones}
              maxLength={1000}
              onChange={(e) => setObservaciones(e.target.value)}
              aria-invalid={!!error}
            />
            <FieldError>{error}</FieldError>
          </Field>
        </>
      }
    />
  )
}
