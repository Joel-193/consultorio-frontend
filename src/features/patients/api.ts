import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated, Resource } from '@/types/api'
import type { Patient, PatientInput } from '@/types/patient'

/** Filtros por columna que admite `GET /patients` (API.md). */
export const PATIENT_FILTERS = ['search', 'numero_historia', 'cedula', 'estado_civil'] as const
export type PatientFilter = (typeof PATIENT_FILTERS)[number]

/** Columnas por las que el backend puede ordenar (`sort=`). */
export const PATIENT_SORTABLE = ['numero_historia', 'apellidos', 'cedula', 'fecha_nacimiento', 'created_at'] as const

export interface PatientListParams {
  filters: Record<PatientFilter, string>
  sort: string | null
  page: number
  perPage: number
}

export const patientKeys = {
  all: ['patients'] as const,
  list: (params: PatientListParams) => ['patients', 'list', params] as const,
  detail: (id: number) => ['patients', 'detail', id] as const,
}

/** `GET /patients` con búsqueda, filtros, orden y paginación en el servidor. */
export function usePatients(params: PatientListParams) {
  return useQuery({
    queryKey: patientKeys.list(params),
    queryFn: ({ signal }) =>
      api.get<Paginated<Patient>>('/patients', {
        query: { ...params.filters, sort: params.sort, page: params.page, per_page: params.perPage },
        signal,
      }),
    placeholderData: keepPreviousData,
  })
}

/** `GET /patients/{id}` */
export function usePatient(id: number) {
  return useQuery({
    queryKey: patientKeys.detail(id),
    queryFn: ({ signal }) => api.get<Resource<Patient>>(`/patients/${id}`, { signal }).then((r) => r.data),
    enabled: Number.isInteger(id) && id > 0,
  })
}

export function useCreatePatient() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: PatientInput) => api.post<Resource<Patient>>('/patients', input).then((r) => r.data),
    onSuccess: (patient) => {
      queryClient.setQueryData(patientKeys.detail(patient.id), patient)
      return queryClient.invalidateQueries({ queryKey: patientKeys.all })
    },
  })
}

export function useUpdatePatient(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: PatientInput) =>
      api.put<Resource<Patient>>(`/patients/${id}`, input).then((r) => r.data),
    onSuccess: (patient) => {
      queryClient.setQueryData(patientKeys.detail(id), patient)
      return queryClient.invalidateQueries({ queryKey: patientKeys.all })
    },
  })
}

export function useDeletePatient() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.delete(`/patients/${id}`),
    // 409 (citas pendientes) lo muestra el diálogo de eliminar, con la lista de citas.
    meta: { handledStatuses: [409] },
    onSuccess: (_data, id) => {
      // La ficha puede seguir en pantalla hasta salir de ella: se marca como vieja sin volver a pedirla.
      void queryClient.invalidateQueries({ queryKey: patientKeys.detail(id), refetchType: 'none' })
      return queryClient.invalidateQueries({ queryKey: ['patients', 'list'] })
    },
  })
}

export type EstadoCedula = { estado: 'disponible' | 'activo' } | { estado: 'eliminado'; patient_id: number }

/**
 * `GET /patients/check-cedula` (solo secretaria): ¿la cédula está libre? Sin datos personales.
 * Llamada directa (sin TanStack Query) para que un fallo no muestre el toast global: el alta
 * sigue validando la cédula en `POST /patients`.
 */
export function checkCedula(cedula: string, signal?: AbortSignal) {
  return api.get<Resource<EstadoCedula>>('/patients/check-cedula', { query: { cedula }, signal }).then((r) => r.data)
}

/** `POST /patients/{id}/restore` (solo secretaria): vuelve a activar un paciente eliminado. */
export function useRestorePatient() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.post<Resource<Patient>>(`/patients/${id}/restore`).then((r) => r.data),
    onSuccess: (patient) => {
      queryClient.setQueryData(patientKeys.detail(patient.id), patient)
      return queryClient.invalidateQueries({ queryKey: patientKeys.all })
    },
  })
}
