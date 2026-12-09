import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ShieldCheckIcon } from 'lucide-react'
import { useState } from 'react'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { PaginationBar } from '@/components/PaginationBar'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { formatDateTime } from '@/lib/dates'
import type { Paginated } from '@/types/api'
import { AUDIT_ACCIONES, AUDIT_REGISTROS, type AuditLogEntry } from '@/types/audit'
import type { User } from '@/types/user'
import { type AuditFilters, useAuditLogs } from './api'

const SIN_FILTRO = 'todos'

const EMPTY_FILTERS: AuditFilters = { user_id: '', accion: '', auditable_type: '', from: '', to: '' }

/** Bitácora de accesos y cambios (solo admin). Muestra qué campos cambiaron, nunca sus valores. */
export function AuditPage() {
  const [filters, setFilters] = useState<AuditFilters>(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const query = useAuditLogs(filters, page)
  const users = useQuery({
    queryKey: ['users', 'audit-filter'],
    queryFn: ({ signal }) => api.get<Paginated<User>>('/users', { query: { per_page: 100 }, signal }),
    placeholderData: keepPreviousData,
  })

  const update = (patch: Partial<AuditFilters>) => {
    setFilters((current) => ({ ...current, ...patch }))
    setPage(1)
  }

  return (
    <>
      <PageHeader
        title="Auditoría"
        description="Accesos a la historia clínica, consultas y embarazos, y cambios de datos. Solo se muestran los campos que cambiaron, no sus valores."
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Select value={filters.user_id || SIN_FILTRO} onValueChange={(value) => update({ user_id: value === SIN_FILTRO ? '' : value })}>
          <SelectTrigger aria-label="Usuario" className="w-full">
            <SelectValue placeholder="Todos los usuarios" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SIN_FILTRO}>Todos los usuarios</SelectItem>
            {users.data?.data.map((user) => (
              <SelectItem key={user.id} value={String(user.id)}>
                {user.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filters.accion || SIN_FILTRO} onValueChange={(value) => update({ accion: value === SIN_FILTRO ? '' : value })}>
          <SelectTrigger aria-label="Acción" className="w-full">
            <SelectValue placeholder="Todas las acciones" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SIN_FILTRO}>Todas las acciones</SelectItem>
            {Object.entries(AUDIT_ACCIONES).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filters.auditable_type || SIN_FILTRO}
          onValueChange={(value) => update({ auditable_type: value === SIN_FILTRO ? '' : value })}
        >
          <SelectTrigger aria-label="Registro" className="w-full">
            <SelectValue placeholder="Todos los registros" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SIN_FILTRO}>Todos los registros</SelectItem>
            {Object.entries(AUDIT_REGISTROS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Input type="date" aria-label="Desde" value={filters.from} onChange={(event) => update({ from: event.target.value })} />
        <Input type="date" aria-label="Hasta" value={filters.to} onChange={(event) => update({ to: event.target.value })} />
      </div>

      {query.isError ? (
        <ErrorState message="No se pudo cargar la bitácora." onRetry={() => void query.refetch()} />
      ) : query.isLoading ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Cargando la bitácora…</p>
      ) : !query.data?.data.length ? (
        <EmptyState icon={ShieldCheckIcon} title="Sin registros" description="No hay accesos ni cambios con esos filtros." />
      ) : (
        <>
          <div className="overflow-x-auto rounded-md border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha y hora</TableHead>
                  <TableHead>Usuario</TableHead>
                  <TableHead>Acción</TableHead>
                  <TableHead>Registro</TableHead>
                  <TableHead>Campos cambiados</TableHead>
                  <TableHead>IP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.data.map((entry: AuditLogEntry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="whitespace-nowrap tabular-nums">{formatDateTime(entry.created_at)}</TableCell>
                    <TableCell>{entry.usuario?.nombre ?? '—'}</TableCell>
                    <TableCell>{AUDIT_ACCIONES[entry.accion]}</TableCell>
                    <TableCell>
                      {entry.registro ? `${AUDIT_REGISTROS[entry.registro.tipo] ?? 'Registro'} #${entry.registro.id}` : '—'}
                    </TableCell>
                    <TableCell>{entry.campos_cambiados.length ? entry.campos_cambiados.join(', ') : '—'}</TableCell>
                    <TableCell className="tabular-nums">{entry.ip ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="mt-4">
            <PaginationBar
              meta={query.data.meta}
              disabled={query.isFetching}
              onPageChange={(next) => {
                setPage(next)
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            />
          </div>
        </>
      )}
    </>
  )
}
