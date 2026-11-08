import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { todayApi } from '@/lib/dates'
import { avisarNoExiste, isNotFound } from '@/lib/not-found'
import type { Paginated, Resource } from '@/types/api'
import type {
  Agenda,
  Appointment,
  AppointmentInput,
  AvailableSlots,
  CitaPorReprogramar,
  RescheduleInput,
  StatusInput,
} from '@/types/appointment'

/** Filtros de `GET /appointments` que usa el listado (API.md). */
export const APPOINTMENT_FILTERS = ['from', 'to', 'status', 'patient_id'] as const
export type AppointmentFilter = (typeof APPOINTMENT_FILTERS)[number]

export interface AppointmentListParams {
  filters: Record<AppointmentFilter, string>
  /** `fecha`, `-fecha`, `estado` o `-estado`. */
  sort: string
  page: number
  perPage: number
}

export const appointmentKeys = {
  all: ['appointments'] as const,
  agenda: (from: string, to: string) => ['appointments', 'agenda', from, to] as const,
  list: (params: AppointmentListParams) => ['appointments', 'list', params] as const,
  detail: (id: number) => ['appointments', 'detail', id] as const,
  slots: (date: string) => ['appointments', 'slots', date] as const,
  /** Citas pendientes dentro de un bloqueo: bajo `all`, para refrescarse al cambiar o reprogramar una cita. */
  blockAffected: (blockId: number) => ['appointments', 'block-affected', blockId] as const,
  /** Citas por reprogramar: bajo `all`, para salir de la lista al reprogramar o cancelar. */
  toReschedule: ['appointments', 'to-reschedule'] as const,
}

/** `GET /appointments/agenda` del rango visible del calendario (máx. 62 días). */
export function useAgenda(range: { from: string; to: string } | null) {
  return useQuery<Agenda>({
    queryKey: appointmentKeys.agenda(range?.from ?? '', range?.to ?? ''),
    queryFn: ({ signal }) =>
      api
        .get<Resource<Agenda>>('/appointments/agenda', { query: { from: range!.from, to: range!.to }, signal })
        .then((r) => r.data),
    enabled: range !== null,
    placeholderData: keepPreviousData,
  })
}

/**
 * Agenda de hoy para Inicio. Se refresca cada 60 s con la pestaña visible (en pausa si está oculta,
 * el valor por defecto de `refetchIntervalInBackground`) y al volver a ella.
 * `networkMode: 'always'`: sin red debe fallar y avisarse; por defecto TanStack se pausaría en silencio.
 */
export function useTodayAgenda() {
  const hoy = todayApi()
  const query = useQuery<Agenda>({
    queryKey: appointmentKeys.agenda(hoy, hoy),
    queryFn: ({ signal }) =>
      api.get<Resource<Agenda>>('/appointments/agenda', { query: { from: hoy, to: hoy }, signal }).then((r) => r.data),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    networkMode: 'always',
    meta: { notifyOnce: true },
  })
  // TanStack solo vuelve a renderizar por las propiedades leídas. Sin leer estas dos, un refresco sin datos
  // nuevos no actualizaría «Retrasada» ni el cambio de día.
  void query.dataUpdatedAt
  void query.errorUpdatedAt
  return query
}

/**
 * `GET /appointments/to-reschedule` (médico y secretaria): citas programadas que caen en un bloqueo o fuera de turno.
 * Las comparten la campana, la agenda y el panel de la cita. `meta.silent`: el error se muestra en la pestaña.
 */
export function useToReschedule(enabled = true) {
  return useQuery<CitaPorReprogramar[]>({
    queryKey: appointmentKeys.toReschedule,
    queryFn: ({ signal }) =>
      api.get<Resource<CitaPorReprogramar[]>>('/appointments/to-reschedule', { signal }).then((r) => r.data),
    enabled,
    networkMode: 'always',
    refetchOnWindowFocus: true,
    meta: { silent: true },
  })
}

/** `GET /appointments` (RF17), filtrado y paginado en el servidor. */
export function useAppointments(params: AppointmentListParams) {
  return useQuery({
    queryKey: appointmentKeys.list(params),
    queryFn: ({ signal }) =>
      api.get<Paginated<Appointment>>('/appointments', {
        query: { ...params.filters, sort: params.sort, page: params.page, per_page: params.perPage },
        signal,
      }),
    placeholderData: keepPreviousData,
  })
}

/** `GET /appointments/{id}` (incluye `registrado_por`). */
export function useAppointment(id: number | null) {
  return useQuery({
    queryKey: appointmentKeys.detail(id ?? 0),
    queryFn: ({ signal }) =>
      api.get<Resource<Appointment>>(`/appointments/${id}`, { signal }).then((r) => r.data),
    enabled: id !== null && Number.isInteger(id) && id > 0,
    // Quien la usa muestra su propio mensaje, más concreto que el 404 genérico de la API.
    meta: { handledStatuses: [404] },
  })
}

/** `GET /schedule/available-slots?date=` para el selector de hora. */
export function useAvailableSlots(date: string, ignoreAppointmentId?: number) {
  return useQuery({
    queryKey: [...appointmentKeys.slots(date), ignoreAppointmentId ?? null],
    queryFn: ({ signal }) =>
      api
        .get<Resource<AvailableSlots>>('/schedule/available-slots', {
          query: { date, ...(ignoreAppointmentId && { ignore_appointment_id: ignoreAppointmentId }) },
          signal,
        })
        .then((r) => r.data),
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(date),
    staleTime: 0,
  })
}

/** Tras cualquier cambio: agenda, listado, detalle y horarios libres quedan desactualizados. */
function useAfterChange() {
  const queryClient = useQueryClient()
  return (appointment?: Appointment) => {
    if (appointment) {
      queryClient.setQueryData<Appointment>(appointmentKeys.detail(appointment.id), (old) => ({
        ...appointment,
        registrado_por: appointment.registrado_por ?? old?.registrado_por,
      }))
    }
    return queryClient.invalidateQueries({
      queryKey: appointmentKeys.all,
      predicate: (query) => query.queryKey[1] !== 'detail',
    })
  }
}

export function useCreateAppointment() {
  const afterChange = useAfterChange()
  return useMutation({
    mutationFn: (input: AppointmentInput) =>
      api.post<Resource<Appointment>>('/appointments', input).then((r) => r.data),
    onSuccess: (appointment) => afterChange(appointment),
  })
}

export function useRescheduleAppointment() {
  const afterChange = useAfterChange()
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: RescheduleInput }) =>
      api.put<Resource<Appointment>>(`/appointments/${id}`, input).then((r) => r.data),
    onSuccess: (appointment) => afterChange(appointment),
  })
}

export function useChangeAppointmentStatus() {
  const afterChange = useAfterChange()
  return useMutation({
    // Sin red debe fallar y avisarse. Pausada dejaría el diálogo bloqueado y enviaría el cambio al reconectar.
    networkMode: 'always',
    mutationFn: ({ id, input }: { id: number; input: StatusInput }) =>
      api.patch<Resource<Appointment>>(`/appointments/${id}/status`, input).then((r) => r.data),
    meta: { handledStatuses: [404] },
    onSuccess: (appointment) => afterChange(appointment),
    onError: (error) => {
      if (!isNotFound(error)) return
      avisarNoExiste()
      void afterChange()
    },
  })
}

/** Refresca la agenda y el listado (p. ej. si la API rechazó un movimiento). */
export function useRefreshAppointments() {
  const afterChange = useAfterChange()
  return () => afterChange()
}
