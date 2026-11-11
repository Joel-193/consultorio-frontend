import { BadgeCheckIcon, BanIcon, FileTextIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { TableActionButton } from '@/components/data-table/TableActionButton'
import { formatMoney } from '@/lib/money'
import type { Payment } from '@/types/payment'
import { useConfirmPayment } from './api'
import { openReceipt } from './receipt'

interface PaymentActionsProps {
  payment: Payment
  onVoid: (payment: Payment) => void
}

/** Opciones de un pago: recibo (todos), confirmar transferencia y anular (solo la secretaria). */
export function PaymentActions({ payment, onVoid }: PaymentActionsProps) {
  const { user } = useAuth()
  const manage = can.managePayments(user?.rol)
  const confirm = useConfirmPayment()
  const [confirming, setConfirming] = useState(false)

  return (
    <>
      <TableActionButton label="Ver recibo" icon={FileTextIcon} onClick={() => void openReceipt(payment.id)} />
      {manage && payment.estado === 'pendiente' && (
        <TableActionButton label="Confirmar transferencia" icon={BadgeCheckIcon} onClick={() => setConfirming(true)} />
      )}
      {manage && payment.estado !== 'anulado' && (
        <TableActionButton label="Anular" icon={BanIcon} tone="destructive" onClick={() => onVoid(payment)} />
      )}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        pending={confirm.isPending}
        title={`¿Confirmar la transferencia del recibo ${payment.numero_recibo}?`}
        description={
          <p>
            Verifique en el banco que llegó {formatMoney(payment.monto)}
            {payment.banco ? ` a ${payment.banco}` : ''} con la referencia <strong>{payment.referencia}</strong>. El
            pago pasará a «Pagado».
          </p>
        }
        confirmLabel="Sí, llegó el dinero"
        onConfirm={() =>
          confirm.mutate(payment.id, {
            onSuccess: () => toast.success(`Transferencia del recibo ${payment.numero_recibo} confirmada.`),
            onSettled: () => setConfirming(false),
          })
        }
      />
    </>
  )
}
