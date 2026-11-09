import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { appointmentKeys } from '@/features/appointments/api'
import { api } from '@/lib/api'
import type { Paginated, Resource } from '@/types/api'
import type { Consultation, ConsultationClinicalInput, ConsultationInput } from '@/types/clinical'

export const consultationKeys = {
  all: ['consultations'] as const,
  byPatient: (patientId: number, page: number, perPage: number) =>
    ['consultations', 'patient', patientId, page, perPage] as const,
  detail: (id: number) => ['consultations', 'detail', id] as const,
}

/** `GET /patients/{id}/consultations` (RF12): más recientes primero, paginado. También para eliminados. */
export function usePatientConsultations(patientId: number, page: number, perPage: number, enabled = true) {
  return useQuery({
    queryKey: consultationKeys.byPatient(patientId, page, perPage),
    queryFn: ({ signal }) =>
      api.get<Paginated<Consultation>>(`/patients/${patientId}/consultations`, {
        query: { page, per_page: perPage },
        signal,
      }),
    enabled: enabled && Number.isInteger(patientId) && patientId > 0,
    placeholderData: keepPreviousData,
  })
}

/** `GET /consultations/{id}` */
export function useConsultation(id: number) {
  return useQuery({
    queryKey: consultationKeys.detail(id),
    queryFn: ({ signal }) => api.get<Resource<Consultation>>(`/consultations/${id}`, { signal }).then((r) => r.data),
    enabled: Number.isInteger(id) && id > 0,
  })
}

/** `POST /consultations`. Con `appointment_id`, la cita pasa a `atendida`: se refresca la agenda. */
export function useCreateConsultation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ConsultationInput) =>
      api.post<Resource<Consultation>>('/consultations', input).then((r) => r.data),
    onSuccess: (consulta) => {
      queryClient.setQueryData(consultationKeys.detail(consulta.id), consulta)
      // Se espera el refresco: al volver a la agenda la cita ya aparece como atendida.
      return Promise.all([
        // 'all': la agenda o el listado no están montados mientras se llena el formulario.
        queryClient.invalidateQueries({ queryKey: appointmentKeys.all, refetchType: 'all' }),
        queryClient.invalidateQueries({ queryKey: ['consultations', 'patient', consulta.patient.id] }),
        // Con `control_prenatal` cambian los controles y el n.º de controles del embarazo.
        ...(consulta.control_prenatal ? [queryClient.invalidateQueries({ queryKey: ['pregnancies'] })] : []),
      ])
    },
  })
}

/** `PUT /consultations/{id}`: corrección, solo el médico autor. */
export function useUpdateConsultation(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ConsultationClinicalInput) =>
      api.put<Resource<Consultation>>(`/consultations/${id}`, input).then((r) => r.data),
    onSuccess: (consulta) => {
      queryClient.setQueryData(consultationKeys.detail(id), consulta)
      return queryClient.invalidateQueries({ queryKey: ['consultations', 'patient', consulta.patient.id] })
    },
  })
}
