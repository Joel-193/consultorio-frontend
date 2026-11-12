import { openPdf } from '@/lib/open-pdf'

/** Recibo PDF del pago en una pestaña nueva. */
export const openReceipt = (paymentId: number) => openPdf(`/payments/${paymentId}/receipt`, undefined, 'No se pudo abrir el recibo.')

/** Cierre de caja del día en PDF (totales, pagos y firmas). */
export const openCashClosingPdf = (date: string) => openPdf('/cash-closing/pdf', { date }, 'No se pudo abrir el cierre de caja.')
