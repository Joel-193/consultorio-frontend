import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, Resource } from '@/types/api'
import type { AppNotification } from '@/types/notification'

/** Cada cuánto se revisan las notificaciones (no hay websockets en el proyecto). */
export const INTERVALO_NOTIFICACIONES = 30_000

export const notificationKeys = {
  all: ['notifications'] as const,
  count: ['notifications', 'count'] as const,
  list: (soloNoLeidas: boolean) => ['notifications', 'list', soloNoLeidas] as const,
}

/**
 * `GET /notifications/unread-count`, para la insignia. Se refresca cada 30 s con la pestaña visible y al volver a ella.
 * `notifyOnce`: sin conexión avisa una vez, no en cada refresco.
 */
export function useUnreadCount() {
  return useQuery<number>({
    queryKey: notificationKeys.count,
    queryFn: ({ signal }) =>
      api.get<Resource<{ no_leidas: number }>>('/notifications/unread-count', { signal }).then((r) => r.data.no_leidas),
    refetchInterval: INTERVALO_NOTIFICACIONES,
    refetchOnWindowFocus: true,
    networkMode: 'always',
    meta: { notifyOnce: true },
  })
}

/** `GET /notifications`, de 20 en 20, más nuevas primero. Solo mientras el panel está abierto. */
export function useNotifications(soloNoLeidas: boolean, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: notificationKeys.list(soloNoLeidas),
    queryFn: ({ pageParam, signal }) =>
      api.get<Paginated<AppNotification>>('/notifications', {
        query: { no_leidas: soloNoLeidas ? 1 : 0, page: pageParam, per_page: 20 },
        signal,
      }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
    enabled,
    refetchInterval: enabled ? INTERVALO_NOTIFICACIONES : false,
    networkMode: 'always',
    meta: { silent: true },
  })
}

/** `PATCH /notifications/{id}/read`. Marcarla otra vez no cambia nada en el backend. */
export function useMarkAsRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.patch(`/notifications/${id}/read`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  })
}

/** `POST /notifications/read-all`. */
export function useMarkAllAsRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  })
}
