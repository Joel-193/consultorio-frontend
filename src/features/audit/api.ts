import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Paginated } from '@/types/api'
import type { AuditLogEntry } from '@/types/audit'

export interface AuditFilters {
  user_id: string
  accion: string
  auditable_type: string
  from: string
  to: string
}

export const auditKeys = {
  list: (filters: AuditFilters, page: number) => ['audit-logs', 'list', filters, page] as const,
}

/** `GET /audit-logs` (solo admin): bitácora paginada y filtrada en el servidor. */
export function useAuditLogs(filters: AuditFilters, page: number) {
  return useQuery({
    queryKey: auditKeys.list(filters, page),
    queryFn: ({ signal }) =>
      api.get<Paginated<AuditLogEntry>>('/audit-logs', { query: { ...filters, page, per_page: 20 }, signal }),
    placeholderData: keepPreviousData,
  })
}
