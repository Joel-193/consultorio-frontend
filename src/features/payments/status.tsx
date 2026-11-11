import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import {
  ESTADO_PAGO_CONSULTA_LABELS,
  ESTADO_PAGO_LABELS,
  type EstadoPago,
  type EstadoPagoConsulta,
  type Payment,
} from '@/types/payment'

const ESTADO_CLASS: Record<EstadoPago | EstadoPagoConsulta, string> = {
  pagado: 'border-success/30 bg-success/10 text-success',
  pendiente: 'border-transparent bg-warning text-warning-foreground',
  anulado: 'border-destructive/30 bg-destructive/10 text-destructive line-through',
  sin_pago: 'text-muted-foreground',
}

/** «Pagado» / «Pendiente» / «Anulado». */
export function PaymentStatusBadge({ estado, className }: { estado: EstadoPago; className?: string }) {
  return (
    <Badge variant="outline" className={cn(ESTADO_CLASS[estado], className)}>
      {ESTADO_PAGO_LABELS[estado]}
    </Badge>
  )
}

/** Lo que ve el médico en sus consultas: «Pagada», «Pago por confirmar» o «Sin pago». */
export function ConsultationPaymentBadge({ estado, className }: { estado: EstadoPagoConsulta; className?: string }) {
  return (
    <Badge variant="outline" className={cn(ESTADO_CLASS[estado], className)}>
      {ESTADO_PAGO_CONSULTA_LABELS[estado]}
    </Badge>
  )
}

/** «Efectivo» o «Transferencia · Banco · Ref. 0045». */
export function PaymentMethodText({ payment }: { payment: Payment }) {
  if (payment.metodo_pago === 'efectivo') return <>Efectivo</>
  return (
    <span className="inline-flex flex-col items-center leading-tight">
      <span>Transferencia</span>
      <span className="text-xs text-muted-foreground">
        {payment.banco ? `${payment.banco} · ` : ''}Ref. {payment.referencia}
      </span>
    </span>
  )
}
