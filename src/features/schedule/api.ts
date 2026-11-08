import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/auth/useAuth'
import { appointmentKeys } from '@/features/appointments/api'
import { api } from '@/lib/api'
import { avisarNoExiste, isNotFound } from '@/lib/not-found'
import type { Resource } from '@/types/api'
import type {
  Appointment,
  BusinessHour,
  BusinessHourInput,
  CitaAfectada,
  EstadoBloqueo,
  SavedBlock,
  SavedHour,
  ScheduleBlock,
  ScheduleBlockInput,
  TipoBloqueo,
} from '@/types/appointment'
import { toAffected } from './schedule-utils'

export const scheduleKeys = {
  all: ['schedule'] as const,
  hours: ['schedule', 'hours'] as const,
  blocks: ['schedule', 'blocks'] as const,
  blockList: (filtros: BlockFilters) => ['schedule', 'blocks', filtros] as const,
}

/** Filtros de `GET /schedule/blocks`. Sin filtros: los que terminan hoy o después. */
export interface BlockFilters {
  tipo?: TipoBloqueo
  estado?: EstadoBloqueo
  from?: string
  to?: string
  search?: string
}

/** `GET /schedule/hours`. `networkMode: 'always'`: sin red debe fallar y avisarse, no pausarse en silencio. */
export function useBusinessHours() {
  return useQuery<BusinessHour[]>({
    queryKey: scheduleKeys.hours,
    queryFn: ({ signal }) => api.get<Resource<BusinessHour[]>>('/schedule/hours', { signal }).then((r) => r.data),
    networkMode: 'always',
  })
}

/**
 * La agenda y los horarios libres dependen del horario y de los bloqueos.
 * `blockGone`: bloqueo que ya no existe; sus citas no se vuelven a pedir porque darían 404.
 */
function useAfterScheduleChange() {
  const queryClient = useQueryClient()
  return (blockGone?: number) => {
    const clave = blockGone === undefined ? null : appointmentKeys.blockAffected(blockGone)
    void queryClient.invalidateQueries({ queryKey: scheduleKeys.all })
    void queryClient.invalidateQueries({
      queryKey: appointmentKeys.all,
      predicate: (query) => !clave || query.queryKey[1] !== clave[1] || query.queryKey[2] !== clave[2],
    })
  }
}

/** Para mutaciones sobre un registro existente: el 404 se avisa aquí, aunque el panel ya se haya cerrado. */
const SIN_AVISO_GLOBAL_404 = { handledStatuses: [404] }

/** `POST` o `PUT /schedule/hours`. Sin red falla y avisa: pausado, se enviaría al reconectar. */
export function useSaveBusinessHour() {
  const { user } = useAuth()
  const afterChange = useAfterScheduleChange()
  return useMutation({
    networkMode: 'always',
    mutationFn: async ({ id, input }: { id?: number; input: BusinessHourInput }) => {
      const saved = await (id
        ? api.put<SavedHour>(`/schedule/hours/${id}`, input)
        : api.post<SavedHour>('/schedule/hours', input))
      return { data: saved.data, citas_afectadas: toAffected(saved.citas_afectadas ?? [], user?.rol) }
    },
    meta: SIN_AVISO_GLOBAL_404,
    onSuccess: () => afterChange(),
    onError: (error) => {
      if (!isNotFound(error)) return
      avisarNoExiste()
      afterChange()
    },
  })
}

/** `DELETE /schedule/hours/{id}`: responde 200 con las citas que quedan fuera del horario. */
export function useDeleteBusinessHour() {
  const { user } = useAuth()
  const afterChange = useAfterScheduleChange()
  return useMutation({
    networkMode: 'always',
    mutationFn: async (id: number) => {
      const { citas_afectadas } = await api.delete<{ citas_afectadas: CitaAfectada[] }>(`/schedule/hours/${id}`)
      return toAffected(citas_afectadas, user?.rol)
    },
    meta: SIN_AVISO_GLOBAL_404,
    onSuccess: () => afterChange(),
    onError: (error) => {
      if (!isNotFound(error)) return
      avisarNoExiste()
      afterChange()
    },
  })
}

/** `GET /schedule/blocks` con filtros. Al volver a la pestaña, por si se crearon en otro equipo. */
export function useScheduleBlocks(filtros: BlockFilters = {}) {
  return useQuery<ScheduleBlock[]>({
    queryKey: scheduleKeys.blockList(filtros),
    queryFn: ({ signal }) =>
      api.get<Resource<ScheduleBlock[]>>('/schedule/blocks', { query: { ...filtros }, signal }).then((r) => r.data),
    placeholderData: (previous) => previous,
    networkMode: 'always',
    refetchOnWindowFocus: true,
  })
}

/**
 * `POST` o `PUT /schedule/blocks`. Las citas afectadas se reducen aquí, al recibirlas, para que el resto de
 * los datos no quede en la caché de la mutación ni llegue a ningún componente.
 */
export function useSaveScheduleBlock() {
  const { user } = useAuth()
  const afterChange = useAfterScheduleChange()
  return useMutation({
    networkMode: 'always',
    mutationFn: async ({ id, input }: { id?: number; input: ScheduleBlockInput }) => {
      const saved = await (id
        ? api.put<SavedBlock>(`/schedule/blocks/${id}`, input)
        : api.post<SavedBlock>('/schedule/blocks', input))
      return { data: saved.data, citas_afectadas: toAffected(saved.citas_afectadas, user?.rol) }
    },
    meta: SIN_AVISO_GLOBAL_404,
    onSuccess: () => afterChange(),
    onError: (error, { id }) => {
      if (!isNotFound(error)) return
      avisarNoExiste()
      afterChange(id)
    },
  })
}

/** `GET /schedule/blocks/preview`: cuántas citas pendientes quedarían dentro del bloqueo, antes de guardarlo. */
export function previewBlockAppointments(input: ScheduleBlockInput) {
  const { fecha_inicio, fecha_fin, hora_inicio, hora_fin } = input
  return api
    .get<{ citas_afectadas: number }>('/schedule/blocks/preview', { query: { fecha_inicio, fecha_fin, hora_inicio, hora_fin } })
    .then((r) => r.citas_afectadas)
}

/** `POST /schedule/blocks/{id}/end-now` («Terminar ahora»): acorta un bloqueo en curso hasta este momento. */
export function useEndBlockNow() {
  const afterChange = useAfterScheduleChange()
  return useMutation({
    networkMode: 'always',
    mutationFn: (id: number) => api.post<Resource<ScheduleBlock>>(`/schedule/blocks/${id}/end-now`).then((r) => r.data),
    meta: SIN_AVISO_GLOBAL_404,
    onSuccess: () => afterChange(),
    onError: (error, id) => {
      if (!isNotFound(error)) return
      avisarNoExiste()
      afterChange(id)
    },
  })
}

/** `DELETE /schedule/blocks/{id}`. */
export function useDeleteScheduleBlock() {
  const afterChange = useAfterScheduleChange()
  return useMutation({
    networkMode: 'always',
    mutationFn: (id: number) => api.delete(`/schedule/blocks/${id}`),
    meta: SIN_AVISO_GLOBAL_404,
    onSuccess: (_data, id) => afterChange(id),
    onError: (error, id) => {
      if (!isNotFound(error)) return
      avisarNoExiste()
      afterChange(id)
    },
  })
}

/**
 * `GET /schedule/blocks/{id}/affected-appointments`. Solo al desplegar: el conteo ya viene en `citas_por_reprogramar`.
 * `meta.silent`: su error se muestra junto al bloqueo.
 */
export function useAffectedAppointments(blockId: number, enabled = true) {
  return useQuery<Appointment[]>({
    enabled,
    queryKey: appointmentKeys.blockAffected(blockId),
    queryFn: ({ signal }) =>
      api.get<Resource<Appointment[]>>(`/schedule/blocks/${blockId}/affected-appointments`, { signal }).then((r) => r.data),
    networkMode: 'always',
    refetchOnWindowFocus: true,
    meta: { silent: true },
  })
}
