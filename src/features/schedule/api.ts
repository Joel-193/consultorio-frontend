import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/auth/useAuth'
import { appointmentKeys } from '@/features/appointments/api'
import { api } from '@/lib/api'
import { avisarNoExiste, isNotFound } from '@/lib/not-found'
import type { Paginated, Resource } from '@/types/api'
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
  settings: ['schedule', 'settings'] as const,
}

/** Período calculado por la API: hoy, hoy + 6 días, mes actual, o N meses desde hoy (`hacia`). */
export type PeriodoBloqueo = 'hoy' | 'semana' | 'mes' | '1m' | '3m' | '6m' | '1a'

/**
 * Filtros de `GET /schedule/blocks` (paginado). Sin fechas: cierres del mes actual; lo demás, de hoy en adelante;
 * con `search` o `estado` y sin fechas, sin límite.
 */
export interface BlockFilters {
  tipo?: TipoBloqueo
  /** `vigente`: próximos y en curso. `todos`: cualquier estado y, sin fechas, sin límite de fechas. */
  estado?: EstadoBloqueo | 'vigente' | 'todos'
  from?: string
  to?: string
  /** `auto`: la API usa el primero de `periodos` (separados por coma) que tenga bloqueos, y lo devuelve en `periodo`. */
  periodo?: PeriodoBloqueo | 'auto'
  periodos?: string
  hacia?: 'adelante' | 'atras'
  search?: string
  /** Solo los registrados por el usuario. */
  mias?: 1
}

/** `GET /schedule/settings`: límites definidos una sola vez en el backend. */
export interface ScheduleSettings {
  max_turnos_por_dia: number
  max_duracion_bloqueo_medico_meses: number
  paso_minutos: number
  duracion_minima: number
  duracion_cita: number
}

export function useScheduleSettings() {
  return useQuery<ScheduleSettings>({
    queryKey: scheduleKeys.settings,
    queryFn: ({ signal }) => api.get<Resource<ScheduleSettings>>('/schedule/settings', { signal }).then((r) => r.data),
    staleTime: Infinity,
  })
}

/** Tarjetas por página: el panel pide más al llegar al final de la lista. */
const POR_PAGINA = 10

/**
 * `GET /schedule/blocks` página a página, solo con lo que el panel muestra. `enabled: false` no consulta nada
 * (panel de ausencias del admin hasta pulsar «Buscar»).
 */
export function useBlockPages(filtros: BlockFilters, enabled = true) {
  return useInfiniteQuery({
    queryKey: [...scheduleKeys.blockList(filtros), 'pages'],
    queryFn: ({ pageParam, signal }) =>
      api.get<Paginated<ScheduleBlock> & { periodo?: PeriodoBloqueo }>('/schedule/blocks', {
        query: { ...filtros, page: pageParam, per_page: POR_PAGINA },
        signal,
      }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
    placeholderData: keepPreviousData,
    enabled,
    networkMode: 'always',
    refetchOnWindowFocus: true,
  })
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
      api
        .get<Paginated<ScheduleBlock>>('/schedule/blocks', { query: { ...filtros, per_page: 100 }, signal })
        .then((r) => r.data),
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
