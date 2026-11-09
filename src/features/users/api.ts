import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/auth/useAuth'
import { api } from '@/lib/api'
import type { Paginated, Resource } from '@/types/api'
import type { Rol, User } from '@/types/user'

/** Filtros que admite `GET /users` (API.md). `activo`: `1` / `0`. */
export const USER_FILTERS = ['search', 'rol', 'activo'] as const
export type UserFilter = (typeof USER_FILTERS)[number]

/** Columnas por las que el backend puede ordenar (`sort=`). */
export const USER_SORTABLE = ['nombre', 'email', 'rol', 'created_at'] as const

export interface UserListParams {
  filters: Record<UserFilter, string>
  sort: string | null
  page: number
  perPage: number
}

/** Cuerpo de `POST /users` y `PUT /users/{id}` (en la edición `password` es opcional). */
export interface UserInput {
  nombre: string
  email: string
  telefono: string
  rol?: Rol
  activo?: boolean
  password?: string
}

export const userKeys = {
  all: ['users'] as const,
  list: (params: UserListParams) => ['users', 'list', params] as const,
  detail: (id: number) => ['users', 'detail', id] as const,
}

/** `GET /users` con búsqueda, filtros, orden y paginación en el servidor. */
export function useUsers(params: UserListParams) {
  return useQuery({
    queryKey: userKeys.list(params),
    queryFn: ({ signal }) =>
      api.get<Paginated<User>>('/users', {
        query: {
          ...params.filters,
          sort: params.sort,
          page: params.page,
          per_page: params.perPage,
        },
        signal,
      }),
    placeholderData: keepPreviousData,
  })
}

/** `GET /users/{id}` */
export function useUser(id: number) {
  return useQuery({
    queryKey: userKeys.detail(id),
    queryFn: ({ signal }) => api.get<Resource<User>>(`/users/${id}`, { signal }).then((r) => r.data),
    enabled: Number.isInteger(id) && id > 0,
  })
}

/** Guarda el usuario devuelto en la caché, refresca las listas y, si es el de la sesión, la actualiza. */
function useUserSaved() {
  const queryClient = useQueryClient()
  const { updateUser } = useAuth()
  return (user: User) => {
    queryClient.setQueryData(userKeys.detail(user.id), user)
    updateUser(user)
    return queryClient.invalidateQueries({ queryKey: ['users', 'list'] })
  }
}

export function useCreateUser() {
  const saved = useUserSaved()
  return useMutation({
    mutationFn: (input: UserInput) => api.post<Resource<User>>('/users', input).then((r) => r.data),
    onSuccess: saved,
  })
}

export function useUpdateUser(id: number) {
  const saved = useUserSaved()
  return useMutation({
    mutationFn: (input: Partial<UserInput>) => api.put<Resource<User>>(`/users/${id}`, input).then((r) => r.data),
    onSuccess: saved,
  })
}

/** `DELETE /users/{id}`: desactiva (no borra) y cierra sus sesiones. */
export function useDeactivateUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.delete(`/users/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: userKeys.all }),
  })
}

/** `POST /users/{id}/photo` (admin o el propio usuario). Recibe la imagen ya reducida. */
export function useUploadUserPhoto() {
  const saved = useUserSaved()
  return useMutation({
    mutationFn: ({ id, foto }: { id: number; foto: Blob }) => {
      const form = new FormData()
      form.append('foto', foto, 'foto.jpg')
      return api.upload<Resource<User>>(`/users/${id}/photo`, form).then((r) => r.data)
    },
    // 422 (tipo o tamaño) se muestra bajo la foto.
    meta: { handledStatuses: [422] },
    onSuccess: saved,
  })
}

/** `DELETE /users/{id}/photo`: vuelve a las iniciales. */
export function useDeleteUserPhoto() {
  const saved = useUserSaved()
  return useMutation({
    mutationFn: (id: number) => api.delete<Resource<User>>(`/users/${id}/photo`).then((r) => r.data),
    onSuccess: saved,
  })
}
