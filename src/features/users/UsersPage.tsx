import { FilterXIcon, PencilIcon, PlusIcon, SearchIcon, UserCogIcon, UserRoundSearchIcon } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '@/auth/useAuth'
import { DataTable } from '@/components/data-table/DataTable'
import { DebouncedInput } from '@/components/data-table/DebouncedInput'
import { columnHelper, sortToState, stateToSort } from '@/components/data-table/features'
import { TableActionButton } from '@/components/data-table/TableActionButton'
import { useTableParams } from '@/components/data-table/use-table-params'
import { EmptyState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { UserAvatar } from '@/components/UserAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatDate } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { ROL_LABELS, type User } from '@/types/user'
import { USER_FILTERS, USER_SORTABLE, useUsers } from './api'
import { UserStatusButton } from './UserStatusButton'

const col = columnHelper<User>()
const sortable = (id: string) => (USER_SORTABLE as readonly string[]).includes(id)

/** «Activo» / «Inactivo». */
export function UserStatusBadge({ activo, className }: { activo: boolean; className?: string }) {
  return (
    <Badge
      variant={activo ? 'outline' : 'secondary'}
      className={cn(activo && 'border-success/30 bg-success/10 text-success', className)}
    >
      {activo ? 'Activo' : 'Inactivo'}
    </Badge>
  )
}

/** Columnas de la tabla. El id coincide con el nombre que usa la API para ordenar. */
const columns = col.columns([
  col.accessor('nombre', {
    header: 'Usuario',
    enableSorting: sortable('nombre'),
    enableHiding: false,
    cell: ({ row }) => (
      <span className="inline-flex items-center gap-3">
        <UserAvatar user={row.original} />
        <span className="font-medium">{row.original.nombre}</span>
      </span>
    ),
  }),
  col.accessor('email', {
    header: 'Correo',
    enableSorting: sortable('email'),
    cell: (info) => <span className="text-muted-foreground">{info.getValue()}</span>,
  }),
  col.accessor('telefono', {
    header: 'Celular',
    enableSorting: false,
    cell: (info) => <span className="tabular-nums">{info.getValue() ?? '—'}</span>,
  }),
  col.accessor('rol', {
    header: 'Rol',
    enableSorting: sortable('rol'),
    cell: (info) => ROL_LABELS[info.getValue()],
  }),
  col.accessor('activo', {
    header: 'Estado',
    enableSorting: false,
    cell: (info) => <UserStatusBadge activo={info.getValue()} />,
  }),
  col.accessor('created_at', {
    header: 'Creado',
    enableSorting: sortable('created_at'),
    cell: (info) => <span className="tabular-nums">{formatDate(info.getValue())}</span>,
  }),
])

const HIDDEN_BY_DEFAULT = { created_at: false }
const TODOS = 'todos'
const COLUMN_FILTERS = ['rol', 'activo'] as const

/** `/users` — cuentas del personal (solo admin). */
export function UsersPage() {
  const { user: me } = useAuth()
  const location = useLocation()
  const params = useTableParams(USER_FILTERS)
  const { filters, page, perPage, sort } = params
  const query = useUsers({ filters, sort, page, perPage })
  const meta = query.data?.meta
  // Al volver desde la edición se regresa a esta misma vista (página, filtros, orden).
  const from = location.pathname + location.search

  // Si la página actual quedó vacía, ir a la última.
  const lastPage = meta?.last_page
  const { setPage } = params
  useEffect(() => {
    if (lastPage && page > lastPage) setPage(lastPage)
  }, [lastPage, page, setPage])

  const filtering = params.activeFilters > 0

  return (
    <>
      <PageHeader
        title="Usuarios"
        description="Cree y administre las cuentas del personal: administradores, médicos y secretarias."
        actions={
          <Button asChild>
            <Link to="/users/new" state={{ from }}>
              <PlusIcon />
              Nuevo usuario
            </Link>
          </Button>
        }
      />

      <DataTable
        id="usuarios"
        columns={columns}
        defaultColumnVisibility={HIDDEN_BY_DEFAULT}
        data={query.data?.data}
        getRowId={(u) => String(u.id)}
        meta={meta}
        sorting={sortToState(sort)}
        onSortingChange={(next) => params.setSort(stateToSort(next))}
        perPage={perPage}
        onPerPageChange={params.setPerPage}
        onPageChange={(next) => {
          params.setPage(next)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRefresh={() => void query.refetch()}
        search={
          <DebouncedInput
            type="search"
            icon={<SearchIcon />}
            value={filters.search}
            onChange={(value) => params.setFilter('search', value)}
            placeholder="Buscar por nombre o correo…"
            aria-label="Buscar usuario"
            className="h-9"
          />
        }
        activeFilters={COLUMN_FILTERS.filter((key) => filters[key]).length}
        onClearFilters={() => params.clearFilters(COLUMN_FILTERS)}
        filters={
          <>
            <Field>
              <FieldLabel htmlFor="filtro-rol">Rol</FieldLabel>
              <Select
                value={filters.rol || TODOS}
                onValueChange={(value) => params.setFilter('rol', value === TODOS ? '' : value)}
              >
                <SelectTrigger id="filtro-rol" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todos</SelectItem>
                  {Object.entries(ROL_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="filtro-estado">Estado</FieldLabel>
              <Select
                value={filters.activo || TODOS}
                onValueChange={(value) => params.setFilter('activo', value === TODOS ? '' : value)}
              >
                <SelectTrigger id="filtro-estado" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todos</SelectItem>
                  <SelectItem value="1">Activos</SelectItem>
                  <SelectItem value="0">Inactivos</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </>
        }
        empty={
          filtering ? (
            <EmptyState
              icon={UserRoundSearchIcon}
              title="Sin resultados"
              description="Ningún usuario coincide con la búsqueda o los filtros."
              action={
                <Button variant="outline" onClick={() => params.clearFilters()}>
                  <FilterXIcon />
                  Quitar búsqueda y filtros
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={UserCogIcon}
              title="Aún no hay usuarios"
              description="Cree la primera cuenta con el botón «Nuevo usuario»."
            />
          )
        }
        rowActions={(user) => (
          <>
            <TableActionButton label="Editar" icon={PencilIcon} to={`/users/${user.id}/edit`} state={{ from }} />
            {/* El admin no puede desactivarse a sí mismo (403). */}
            {user.id !== me?.id && <UserStatusButton user={user} />}
          </>
        )}
        mobileRow={(u) => (
          <div className="flex items-center gap-3">
            <UserAvatar user={u} size="md" />
            <div className="min-w-0">
              <p className="truncate font-medium">{u.nombre}</p>
              <p className="truncate text-sm text-muted-foreground">
                {u.email}
                {u.telefono ? ` · ${u.telefono}` : ''}
              </p>
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                {ROL_LABELS[u.rol]}
                <UserStatusBadge activo={u.activo} />
              </p>
            </div>
          </div>
        )}
      />
    </>
  )
}
