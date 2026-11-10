import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { consultationKeys } from '@/features/consultations/api'
import { api } from '@/lib/api'
import type { Paginated, Resource } from '@/types/api'
import type { ClosureInput, Pregnancy, PregnancyInput, PrenatalControl, PrenatalControlInput } from '@/types/pregnancy'

export const pregnancyKeys = {
  all: ['pregnancies'] as const,
  byPatient: (patientId: number) => ['pregnancies', 'patient', patientId] as const,
  controls: (pregnancyId: number) => ['pregnancies', 'controls', pregnancyId] as const,
}

/** Una paciente tiene pocos embarazos: una sola página alcanza. */
const POR_PACIENTE = 50

/** `GET /pregnancies?patient_id=`: primero el `en_curso`, luego FUM más reciente. Sin `controles`. */
export function usePatientPregnancies(patientId: number, enabled = true) {
  return useQuery({
    queryKey: pregnancyKeys.byPatient(patientId),
    queryFn: ({ signal }) =>
      api
        .get<Paginated<Pregnancy>>('/pregnancies', { query: { patient_id: patientId, per_page: POR_PACIENTE }, signal })
        .then((r) => r.data),
    enabled: enabled && Number.isInteger(patientId) && patientId > 0,
  })
}

/** Embarazo en curso de la paciente (`null` si no tiene), a partir del listado. */
export function useOngoingPregnancy(patientId: number, enabled = true) {
  const query = usePatientPregnancies(patientId, enabled)
  return { ...query, data: query.data ? (query.data.find((p) => p.estado === 'en_curso') ?? null) : undefined }
}

/** `GET /pregnancies/{id}/controls`: orden cronológico, sin paginar. */
export function usePregnancyControls(pregnancyId: number, enabled = true) {
  return useQuery({
    queryKey: pregnancyKeys.controls(pregnancyId),
    queryFn: ({ signal }) =>
      api.get<{ data: PrenatalControl[] }>(`/pregnancies/${pregnancyId}/controls`, { signal }).then((r) => r.data),
    enabled: enabled && pregnancyId > 0,
  })
}

/** `POST /pregnancies` (422: un solo embarazo en curso, FUM futura o de más de 45 semanas). */
export function useCreatePregnancy() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: PregnancyInput & { patient_id: number }) =>
      api.post<Resource<Pregnancy>>('/pregnancies', input).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: pregnancyKeys.all }),
  })
}

/**
 * `POST /pregnancies/{id}/close`: cierra un embarazo en curso con motivo y fecha (422 campo por campo;
 * ya cerrado → `errors.estado`).
 */
export function useClosePregnancy(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ClosureInput) =>
      api.post<Resource<Pregnancy>>(`/pregnancies/${id}/close`, input).then((r) => r.data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: pregnancyKeys.all }),
  })
}

/** `PUT /pregnancies/{id}`: corregir (también el cierre) o reabrir (`estado: 'en_curso'` borra el cierre). Cambiar la FUM recalcula las semanas de los controles. */
export function useUpdatePregnancy(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: Partial<PregnancyInput>) =>
      api.put<Resource<Pregnancy>>(`/pregnancies/${id}`, input).then((r) => r.data),
    // Cambiar la FUM recalcula las semanas de los controles que muestran las consultas.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: pregnancyKeys.all }),
        queryClient.invalidateQueries({ queryKey: consultationKeys.all }),
      ]),
  })
}

/** `POST /pregnancies/{id}/controls`, vinculado a una consulta (toma su fecha). */
export function useCreateControl(pregnancyId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: PrenatalControlInput & { consultation_id: number }) =>
      api.post<Resource<PrenatalControl>>(`/pregnancies/${pregnancyId}/controls`, input).then((r) => r.data),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: pregnancyKeys.all }),
        queryClient.invalidateQueries({ queryKey: consultationKeys.all }),
      ]),
  })
}

/** `PUT /pregnancies/{id}/controls/{controlId}`: corrección (queda en la auditoría). */
export function useUpdateControl(pregnancyId: number, controlId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: PrenatalControlInput) =>
      api
        .put<Resource<PrenatalControl>>(`/pregnancies/${pregnancyId}/controls/${controlId}`, input)
        .then((r) => r.data),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: pregnancyKeys.all }),
        queryClient.invalidateQueries({ queryKey: consultationKeys.all }),
      ]),
  })
}
