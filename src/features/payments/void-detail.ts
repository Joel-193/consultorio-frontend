import { formatDateTime } from '@/lib/dates'
import type { Payment } from '@/types/payment'

/** Quién anuló, cuándo y por qué (`null` si el pago no está anulado). */
export function voidDetail(payment: Payment): string | null {
  if (payment.estado !== 'anulado') return null
  return `Anulado el ${formatDateTime(payment.anulado_en)} por ${payment.anulado_por?.nombre ?? '—'}. Motivo: ${payment.motivo_anulacion ?? '—'}`
}
