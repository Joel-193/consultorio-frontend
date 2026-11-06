import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Resource } from '@/types/api'
import type { BusinessHour } from '@/types/appointment'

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
