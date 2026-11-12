import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { consultationKeys } from '@/features/consultations/api'
import { api } from '@/lib/api'
import type { Paginated, Resource } from '@/types/api'
import type { Appointment } from '@/types/appointment'
import type { CashClosing, Payment, PaymentInput, Service } from '@/types/payment'

/** Filtros que admite `GET /payments` (API.md). `search`: paciente o n.º de recibo. */
export const PAYMENT_FILTERS = ['search', 'estado', 'metodo_pago', 'from', 'to'] as const
export type PaymentFilter = (typeof PAYMENT_FILTERS)[number]

/** Columnas por las que el backend puede ordenar (`sort=`). */
export const PAYMENT_SORTABLE = ['numero_recibo', 'fecha_pago', 'monto'] as const

export interface PaymentListParams {
  filters: Record<PaymentFilter, string>
  sort: string | null
  page: number
  perPage: number
}

export const paymentKeys = {
  all: ['payments'] as const,
  list: (params: PaymentListParams) => ['payments', 'list', params] as const,
  cashClosing: (date: string) => ['payments', 'cash-closing', date] as const,
  services: ['services'] as const,
}

/** `GET /payments` con búsqueda, filtros, orden y paginación en el servidor. */
export function usePayments(params: PaymentListParams) {
  return useQuery({
    queryKey: paymentKeys.list(params),
    queryFn: ({ signal }) =>
      api.get<Paginated<Payment>>('/payments', {
        query: { ...params.filters, sort: params.sort, page: params.page, per_page: params.perPage },
        signal,
      }),
    placeholderData: keepPreviousData,
  })
}

/** `GET /cash-closing?date=`: totales del día por método y los pagos registrados ese día. */
export function useCashClosing(date: string) {
  return useQuery<CashClosing>({
    queryKey: paymentKeys.cashClosing(date),
    queryFn: ({ signal }) =>
      api.get<Resource<CashClosing>>('/cash-closing', { query: { date }, signal }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })
}

/** `GET /services?activo=1`: catálogo con precios para cobrar. */
export function useServices() {
  return useQuery({
    queryKey: paymentKeys.services,
    queryFn: ({ signal }) => api.get<Resource<Service[]>>('/services', { query: { activo: 1 }, signal }).then((r) => r.data),
    staleTime: 5 * 60_000,
  })
}

/** Tras registrar, confirmar o anular: listados, cierre de caja y el estado de pago de las consultas. */
function usePaymentChanged() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: paymentKeys.all }),
      queryClient.invalidateQueries({ queryKey: consultationKeys.all }),
    ])
}

/** `POST /payments`: efectivo nace pagado; transferencia, pendiente. */
export function useCreatePayment() {
  const changed = usePaymentChanged()
  return useMutation({
    mutationFn: (input: PaymentInput) => api.post<Resource<Payment>>('/payments', input).then((r) => r.data),
    onSuccess: changed,
  })
}

/** `POST /payments/{id}/confirm`: la transferencia llegó (409 si ya no estaba pendiente: toast global). */
export function useConfirmPayment() {
  const changed = usePaymentChanged()
  return useMutation({
    mutationFn: (id: number) => api.post<Resource<Payment>>(`/payments/${id}/confirm`).then((r) => r.data),
    onSuccess: changed,
  })
}

/** `POST /payments/{id}/void` con el motivo (422 bajo el campo; 409 si ya estaba anulado: toast global). */
export function useVoidPayment() {
  const changed = usePaymentChanged()
  return useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo: string }) =>
      api.post<Resource<Payment>>(`/payments/${id}/void`, { motivo_anulacion: motivo }).then((r) => r.data),
    meta: { handledStatuses: [422] },
    onSuccess: changed,
  })
}

/** `POST /cash-closing`: guarda la foto del cierre del día (solo secretaria). Responde el cierre actualizado. */
export function useCloseCash() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (date: string) => api.post<Resource<CashClosing>>('/cash-closing', { date }).then((r) => r.data),
    onSuccess: (closing) => queryClient.setQueryData(paymentKeys.cashClosing(closing.fecha), closing),
  })
}

/**
 * Últimas citas atendidas del paciente, para vincular el cobro a su consulta (`appointment_id`).
 * La secretaria no ve las consultas: el backend hace el vínculo.
 */
export function useAttendedAppointments(patientId: number | null) {
  return useQuery({
    queryKey: ['appointments', 'attended', patientId] as const,
    queryFn: ({ signal }) =>
      api
        .get<Paginated<Appointment>>('/appointments', {
          query: { patient_id: patientId, status: 'atendida', sort: '-fecha', per_page: 5 },
          signal,
        })
        .then((r) => r.data),
    enabled: !!patientId,
  })
}
