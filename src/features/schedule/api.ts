import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/auth/useAuth'
import { appointmentKeys } from '@/features/appointments/api'
import { api } from '@/lib/api'
import { addDaysApi, todayApi } from '@/lib/dates'
import type { Resource } from '@/types/api'
import type {
  Agenda,
  BusinessHour,
  BusinessHourInput,
  CitaAfectada,
  SavedBlock,
  SavedHour,
  ScheduleBlock,
  ScheduleBlockInput,
} from '@/types/appointment'
import { toAffected } from './schedule-utils'

export const scheduleKeys = {
  all: ['schedule'] as const,
  hours: ['schedule', 'hours'] as const,
  blocks: ['schedule', 'blocks'] as const,
}

/** `GET /schedule/hours`. `networkMode: 'always'`: sin red debe fallar y avisarse, no pausarse en silencio. */
export function useBusinessHours() {
  return useQuery<BusinessHour[]>({
    queryKey: scheduleKeys.hours,
    queryFn: ({ signal }) => api.get<Resource<BusinessHour[]>>('/schedule/hours', { signal }).then((r) => r.data),
    networkMode: 'always',
  })
}

/** La agenda y los horarios libres dependen del horario y de los bloqueos. */
function useAfterScheduleChange() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: scheduleKeys.all })
    void queryClient.invalidateQueries({ queryKey: appointmentKeys.all })
  }
}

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
    onSuccess: afterChange,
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
    onSuccess: afterChange,
  })
}

/** `GET /schedule/blocks`: los que terminan hoy o después. Al volver a la pestaña, por si se crearon en otro equipo. */
export function useScheduleBlocks() {
  return useQuery<ScheduleBlock[]>({
    queryKey: scheduleKeys.blocks,
    queryFn: ({ signal }) => api.get<Resource<ScheduleBlock[]>>('/schedule/blocks', { signal }).then((r) => r.data),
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
    onSuccess: afterChange,
  })
}

/** `DELETE /schedule/blocks/{id}` */
export function useDeleteScheduleBlock() {
  const afterChange = useAfterScheduleChange()
  return useMutation({
    networkMode: 'always',
    mutationFn: (id: number) => api.delete(`/schedule/blocks/${id}`),
    onSuccess: afterChange,
  })
}

/** Máximo de días que admite `GET /appointments/agenda`. */
const VENTANA_AGENDA = 62

/** Rango que cubre la revisión de citas por reprogramar. */
export function agendaWindow() {
  const hoy = todayApi()
  return { hoy, hasta: addDaysApi(hoy, VENTANA_AGENDA) }
}

/**
 * Agenda de la ventana, para las citas por reprogramar. Usa la clave de `appointmentKeys` para que reprogramar la
 * invalide. `meta.silent`: su error se muestra junto a cada bloqueo.
 */
export function useUpcomingAgenda(enabled: boolean) {
  const { hoy, hasta } = agendaWindow()
  return useQuery<Agenda>({
    queryKey: appointmentKeys.agenda(hoy, hasta),
    queryFn: ({ signal }) =>
      api.get<Resource<Agenda>>('/appointments/agenda', { query: { from: hoy, to: hasta }, signal }).then((r) => r.data),
    enabled,
    networkMode: 'always',
    refetchOnWindowFocus: true,
    meta: { silent: true },
  })
}
