import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Resource } from '@/types/api'
import type { ConsultationType, ConsultationTypeInput } from '@/types/consultation-type'

export const consultationTypeKeys = {
  all: ['consultation-types'] as const,
  list: (soloActivos: boolean) => ['consultation-types', { soloActivos }] as const,
}

/** `GET /consultation-types` (sin paginar). `soloActivos`: los que se pueden elegir al agendar. */
export function useConsultationTypes(soloActivos = false) {
  return useQuery<ConsultationType[]>({
    queryKey: consultationTypeKeys.list(soloActivos),
    queryFn: ({ signal }) =>
      api
        .get<Resource<ConsultationType[]>>(`/consultation-types${soloActivos ? '?activo=1' : ''}`, { signal })
        .then((r) => r.data),
    networkMode: 'always',
  })
}

/** `POST` o `PUT /consultation-types` (solo admin). */
export function useSaveConsultationType() {
  const queryClient = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: ({ id, input }: { id?: number; input: ConsultationTypeInput }) =>
      (id
        ? api.put<Resource<ConsultationType>>(`/consultation-types/${id}`, input)
        : api.post<Resource<ConsultationType>>('/consultation-types', input)
      ).then((r) => r.data),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: consultationTypeKeys.all }),
  })
}
