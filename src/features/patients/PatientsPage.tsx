import { EyeIcon, FilterXIcon, PencilIcon, PlusIcon, SearchIcon, UserRoundSearchIcon, UsersIcon } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { DataTable } from '@/components/data-table/DataTable'
import { DebouncedInput } from '@/components/data-table/DebouncedInput'
import { columnHelper, sortToState, stateToSort } from '@/components/data-table/features'
import { TableActionButton } from '@/components/data-table/TableActionButton'
import { useTableParams } from '@/components/data-table/use-table-params'
import { EmptyState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatDate, formatDateTime } from '@/lib/dates'
import { ESTADO_CIVIL_LABELS, type Patient } from '@/types/patient'
import { PATIENT_FILTERS, PATIENT_SORTABLE, usePatients } from './api'
import { DeletePatientButton } from './DeletePatientButton'

const col = columnHelper<Patient>()
const sortable = (id: string) => (PATIENT_SORTABLE as readonly string[]).includes(id)

/** Columnas de la tabla. El id coincide con el nombre que usa la API para ordenar. */
const columns = col.columns([
  col.accessor('numero_historia', {
    header: 'N.º historia',
    enableSorting: sortable('numero_historia'),
    cell: (info) => <span className="font-mono text-xs text-muted-foreground">{info.getValue()}</span>,
  }),
  col.accessor('apellidos', {
    header: 'Paciente',
    enableSorting: sortable('apellidos'),
    enableHiding: false,
    cell: ({ row }) => (
      <span className="font-medium">
        {row.original.apellidos} {row.original.nombres}
      </span>
    ),
  }),
  col.accessor('cedula', {
    header: 'Cédula',
    enableSorting: sortable('cedula'),
    cell: (info) => <span className="tabular-nums">{info.getValue()}</span>,
  }),
  col.accessor('fecha_nacimiento', {
    header: 'Nacimiento',
    enableSorting: sortable('fecha_nacimiento'),
    cell: ({ row }) => (
      <span className="tabular-nums">
        {formatDate(row.original.fecha_nacimiento)}{' '}
        <span className="text-muted-foreground">({row.original.edad} años)</span>
      </span>
    ),
  }),
  col.accessor('estado_civil', {
    header: 'Estado civil',
    enableSorting: false,
    cell: (info) => {
      const value = info.getValue()
      return value ? ESTADO_CIVIL_LABELS[value] : <span className="text-muted-foreground">—</span>
    },
  }),
  col.accessor('telefono', {
    header: 'Teléfono',
    enableSorting: false,
    cell: (info) => <span className="tabular-nums">{info.getValue() ?? '—'}</span>,
  }),
  col.accessor('email', {
    header: 'Correo',
    enableSorting: false,
    cell: (info) => info.getValue() ?? <span className="text-muted-foreground">—</span>,
  }),
  col.accessor('created_at', {
    header: 'Registrado',
    enableSorting: sortable('created_at'),
    cell: (info) => <span className="tabular-nums">{formatDateTime(info.getValue())}</span>,
  }),
])

const HIDDEN_BY_DEFAULT = { email: false, created_at: false }
const TODOS = 'todos'
/** Filtros del panel "Filtros" (la búsqueda general va aparte). */
const COLUMN_FILTERS = ['numero_historia', 'cedula', 'estado_civil'] as const

export function PatientsPage() {
  const { user } = useAuth()
  const location = useLocation()
  const params = useTableParams(PATIENT_FILTERS)
  const { filters, page, perPage, sort } = params
  const query = usePatients({ filters, sort, page, perPage })
  const meta = query.data?.meta
  const canManage = can.managePatients(user?.rol)
  // Al volver desde la ficha o la edición se regresa a esta misma vista (página, filtros, orden).
  const from = location.pathname + location.search

  // Si la página actual quedó vacía (p. ej. tras eliminar el último registro), ir a la última.
  const lastPage = meta?.last_page
  const { setPage } = params
  useEffect(() => {
    if (lastPage && page > lastPage) setPage(lastPage)
  }, [lastPage, page, setPage])

  const filtering = params.activeFilters > 0

  return (
    <>
      <PageHeader
        title="Pacientes"
        description="Busque, filtre y ordene los pacientes registrados."
        actions={
          canManage && (
            <Button asChild>
              <Link to="/patients/new" state={{ from, list: from }}>
                <PlusIcon />
                Nuevo paciente
              </Link>
            </Button>
          )
        }
      />

      <DataTable
        id="pacientes"
        columns={columns}
        defaultColumnVisibility={HIDDEN_BY_DEFAULT}
        data={query.data?.data}
        getRowId={(p) => String(p.id)}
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
            placeholder="Buscar por nombre, cédula o n.º de historia…"
            aria-label="Buscar paciente"
            className="h-9"
          />
        }
        activeFilters={COLUMN_FILTERS.filter((key) => filters[key]).length}
        onClearFilters={() => params.clearFilters(COLUMN_FILTERS)}
        filters={
          <>
            <Field>
              <FieldLabel htmlFor="filtro-historia">N.º historia</FieldLabel>
              <DebouncedInput
                id="filtro-historia"
                value={filters.numero_historia}
                onChange={(value) => params.setFilter('numero_historia', value)}
                placeholder="HC-0000"
                autoComplete="off"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="filtro-cedula">Cédula</FieldLabel>
              <DebouncedInput
                id="filtro-cedula"
                value={filters.cedula}
                onChange={(value) => params.setFilter('cedula', value)}
                placeholder="Parte de la cédula"
                inputMode="numeric"
                maxLength={10}
                autoComplete="off"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="filtro-estado-civil">Estado civil</FieldLabel>
              <Select
                value={filters.estado_civil || TODOS}
                onValueChange={(value) => params.setFilter('estado_civil', value === TODOS ? '' : value)}
              >
                <SelectTrigger id="filtro-estado-civil" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todos</SelectItem>
                  {Object.entries(ESTADO_CIVIL_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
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
              description="Ningún paciente coincide con la búsqueda o los filtros. Revise la ortografía, incluidas las tildes."
              action={
                <Button variant="outline" onClick={() => params.clearFilters()}>
                  <FilterXIcon />
                  Quitar búsqueda y filtros
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={UsersIcon}
              title="Aún no hay pacientes registrados"
              description={canManage ? 'Registre el primer paciente con el botón «Nuevo paciente».' : undefined}
            />
          )
        }
        rowActions={(patient) => (
          <>
            <TableActionButton
              label="Más información"
              icon={EyeIcon}
              to={`/patients/${patient.id}`}
              state={{ from, list: from }}
            />
            {canManage && (
              <>
                <TableActionButton
                  label="Editar"
                  icon={PencilIcon}
                  to={`/patients/${patient.id}/edit`}
                  state={{ from, list: from }}
                />
                <DeletePatientButton patient={patient} />
              </>
            )}
          </>
        )}
        mobileRow={(p) => (
          <>
            <p className="truncate font-medium">
              {p.apellidos} {p.nombres}
            </p>
            <p className="truncate text-sm text-muted-foreground">
              {p.numero_historia} · CI {p.cedula}
            </p>
            <p className="text-sm text-muted-foreground">
              {p.edad} años{p.telefono ? ` · ${p.telefono}` : ''}
            </p>
          </>
        )}
      />
    </>
  )
}
