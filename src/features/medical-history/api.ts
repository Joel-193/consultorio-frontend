import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Resource } from '@/types/api'
import type { MedicalHistory, MedicalHistoryInput } from '@/types/clinical'

export const historyKeys = {
  detail: (patientId: number) => ['medical-history', patientId] as const,
}

/** `GET /patients/{id}/history` (solo médico). Si aún no existe, la API devuelve una vacía (`id: null`). */
export function useMedicalHistory(patientId: number, enabled = true) {
  return useQuery({
    queryKey: historyKeys.detail(patientId),
    queryFn: ({ signal }) =>
      api.get<Resource<MedicalHistory>>(`/patients/${patientId}/history`, { signal }).then((r) => r.data),
    enabled: enabled && Number.isInteger(patientId) && patientId > 0,
  })
}

/**
 * Historia para datos que el médico usa al atender (alergias en Inicio): se refresca como la agenda de hoy,
 * también sin red para que el fallo se vea. Sin aviso global: quien la usa muestra el error junto al dato.
 */
export function useLiveMedicalHistory(patientId: number) {
  return useQuery({
    queryKey: historyKeys.detail(patientId),
    queryFn: ({ signal }) =>
      api.get<Resource<MedicalHistory>>(`/patients/${patientId}/history`, { signal }).then((r) => r.data),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    networkMode: 'always',
    meta: { silent: true },
  })
}

/** `PUT /patients/{id}/history`: crea o actualiza (404 si el paciente está eliminado). */
export function useUpdateMedicalHistory(patientId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: MedicalHistoryInput) =>
      api.put<Resource<MedicalHistory>>(`/patients/${patientId}/history`, input).then((r) => r.data),
    onSuccess: (history) => queryClient.setQueryData(historyKeys.detail(patientId), history),
  })
}
