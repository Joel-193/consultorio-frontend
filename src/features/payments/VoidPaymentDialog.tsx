import { Loader2Icon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { formatMoney } from '@/lib/money'
import type { Payment } from '@/types/payment'
import { useVoidPayment } from './api'

interface VoidPaymentDialogProps {
  payment: Payment | null
  onClose: () => void
}

/** Anular un pago con su motivo. El pago no se borra: conserva su n.º de recibo, marcado «ANULADO». */
export function VoidPaymentDialog({ payment, onClose }: VoidPaymentDialogProps) {
  const voidPayment = useVoidPayment()
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState<string>()

  const close = () => {
    if (voidPayment.isPending) return
    setMotivo('')
    setError(undefined)
    onClose()
  }

  const submit = async () => {
    const text = motivo.trim()
    if (text.length < 5) {
      setError('Indique el motivo de la anulación (al menos 5 caracteres).')
      return
    }
    try {
      await voidPayment.mutateAsync({ id: payment!.id, motivo: text })
      toast.success(`Recibo ${payment!.numero_recibo} anulado.`)
      setMotivo('')
      setError(undefined)
      onClose()
    } catch (e) {
      if (e instanceof ApiError && e.isValidation) setError(e.fieldError('motivo_anulacion') ?? e.message)
      // 409 (ya estaba anulado): lo avisa el toast global.
      else onClose()
    }
  }

  return (
    <AlertDialog open={payment !== null} onOpenChange={(next) => !next && close()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Anular el recibo {payment?.numero_recibo}?</AlertDialogTitle>
          <AlertDialogDescription>
            {payment && (
              <>
                {payment.patient.nombre_completo} · {payment.service.nombre} · {formatMoney(payment.monto)}.
              </>
            )}{' '}
            El pago deja de sumar en la caja, pero no se borra: su recibo queda marcado «ANULADO» y el número no se
            vuelve a usar.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="motivo_anulacion">Motivo *</FieldLabel>
          <Textarea
            id="motivo_anulacion"
            value={motivo}
            maxLength={500}
            aria-invalid={!!error}
            placeholder="Ej.: cobro duplicado, valor equivocado…"
            onChange={(e) => {
              setMotivo(e.target.value)
              if (error) setError(undefined)
            }}
          />
          <FieldDescription>Para corregir un pago, anúlelo y regístrelo de nuevo.</FieldDescription>
          {error && <FieldError>{error}</FieldError>}
        </Field>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={voidPayment.isPending}>Cancelar</AlertDialogCancel>
          <Button variant="destructive" disabled={voidPayment.isPending} onClick={() => void submit()}>
            {voidPayment.isPending && <Loader2Icon className="animate-spin" />}
            Anular pago
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
