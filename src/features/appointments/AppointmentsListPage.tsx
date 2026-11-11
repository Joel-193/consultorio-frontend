import { CalendarClockIcon, CalendarSearchIcon, CalendarX2Icon, EyeIcon, FilterXIcon, PlusIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { DataTable } from '@/components/data-table/DataTable'
import { columnHelper, sortToState, stateToSort } from '@/components/data-table/features'
import { TableActionButton } from '@/components/data-table/TableActionButton'
import { useTableParams } from '@/components/data-table/use-table-params'
import { EmptyState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatDate } from '@/lib/dates'
import { ESTADO_CITA_LABELS, type Appointment } from '@/types/appointment'
import { APPOINTMENT_FILTERS, useAppointments } from './api'
import { AppointmentSheet } from './AppointmentSheet'
import { AppointmentsTabs } from './AppointmentsTabs'
import { PatientPicker } from './PatientPicker'
import { AppointmentStatusBadge, DeletedPatientBadge } from './status'

const col = columnHelper<Appointment>()

/** La API admite `sort` solo por fecha y estado (desempate por hora). */
const columns = col.columns([
  col.accessor('fecha', {
    header: 'Fecha',
    enableHiding: false,
    cell: (info) => <span className="tabular-nums">{formatDate(info.getValue())}</span>,
  }),
  col.accessor('hora_inicio', {
    header: 'Hora',
    enableSorting: false,
    cell: ({ row }) => (
      <span className="tabular-nums">
        {row.original.hora_inicio}–{row.original.hora_fin}
      </span>
    ),
  }),
  col.accessor((c) => c.consultation_type?.nombre ?? '', {
    id: 'tipo',
    header: 'Tipo de consulta',
    enableSorting: false,
    cell: (info) => info.getValue() || <span className="text-muted-foreground">—</span>,
  }),
  col.accessor((c) => c.patient.apellidos, {
    id: 'paciente',
    header: 'Paciente',
    enableSorting: false,
    enableHiding: false,
    // Nombres largos: hasta dos líneas en lugar de ensanchar la tabla (las celdas no hacen salto por defecto).
    cell: ({ row }) => (
      <span className="mx-auto block max-w-56 whitespace-normal">
        <span className="font-medium">
          {row.original.patient.apellidos} {row.original.patient.nombres}
        </span>
        {row.original.patient.deleted_at && <DeletedPatientBadge className="ml-1.5" />}
        <span className="block text-xs text-muted-foreground">CI {row.original.patient.cedula}</span>
      </span>
    ),
  }),
  col.accessor('motivo', {
    header: 'Motivo',
    enableSorting: false,
    cell: (info) => (
      <span className="mx-auto line-clamp-2 max-w-48 whitespace-normal">{info.getValue() ?? <span className="text-muted-foreground">—</span>}</span>
    ),
  }),
  col.accessor('estado', {
    header: 'Estado',
    cell: (info) => <AppointmentStatusBadge estado={info.getValue()} />,
  }),
])

const TODOS = 'todos'
/** Orden del listado si la URL no trae `sort`: lo más reciente primero. */
const DEFAULT_SORT = '-fecha'

/** `/appointments/list`: listado de citas con filtros de fecha, paciente y estado (RF17). */
export function AppointmentsListPage() {
  const { user } = useAuth()
  const location = useLocation()
  const params = useTableParams(APPOINTMENT_FILTERS)
  const { filters, page, perPage } = params
  const sort = params.sort ?? DEFAULT_SORT
  // Un rango al revés no se envía (la API respondería 422); se avisa bajo el campo.
  const rangoInvalido = !!filters.from && !!filters.to && filters.to < filters.from
  const query = useAppointments({ filters: rangoInvalido ? { ...filters, to: '' } : filters, sort, page, perPage })
  const meta = query.data?.meta
  const canManage = can.manageAppointments(user?.rol)
  const from = location.pathname + location.search
  const [selected, setSelected] = useState<Appointment | null>(null)

  const lastPage = meta?.last_page
  const { setPage } = params
  useEffect(() => {
    if (lastPage && page > lastPage) setPage(lastPage)
  }, [lastPage, page, setPage])

  return (
    <>
      <PageHeader
        title="Agenda"
        description="Busque citas por fecha, paciente y estado."
        actions={
          <>
            <AppointmentsTabs />
            {canManage && (
              <Button asChild>
                <Link to="/appointments/new" state={{ from }}>
                  <PlusIcon />
                  Nueva cita
                </Link>
              </Button>
            )}
          </>
        }
      />

      <DataTable
        id="citas"
        columns={columns}
        data={query.data?.data}
        getRowId={(c) => String(c.id)}
        meta={meta}
        sorting={sortToState(sort)}
        onSortingChange={(next) => {
          // Quitar el orden vuelve al de por defecto; desde el de por defecto, pasa a fecha ascendente.
          const nextSort = stateToSort(next) ?? (sort === DEFAULT_SORT ? 'fecha' : DEFAULT_SORT)
          params.setSort(nextSort === DEFAULT_SORT ? null : nextSort)
        }}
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
          <PatientPicker
            value={Number(filters.patient_id) || null}
            onChange={(patient) => params.setFilter('patient_id', patient ? String(patient.id) : '')}
            placeholder="Filtrar por paciente…"
            clearable
            className="w-full sm:max-w-sm"
          />
        }
        activeFilters={(['from', 'to', 'status'] as const).filter((key) => filters[key]).length}
        onClearFilters={() => params.clearFilters(['from', 'to', 'status'])}
        filters={
          <>
            <Field data-invalid={rangoInvalido}>
              <FieldLabel htmlFor="filtro-desde">Desde</FieldLabel>
              <Input
                id="filtro-desde"
                type="date"
                value={filters.from}
                onChange={(e) => params.setFilter('from', e.target.value)}
              />
            </Field>
            <Field data-invalid={rangoInvalido}>
              <FieldLabel htmlFor="filtro-hasta">Hasta</FieldLabel>
              <Input
                id="filtro-hasta"
                type="date"
                value={filters.to}
                min={filters.from || undefined}
                onChange={(e) => params.setFilter('to', e.target.value)}
                aria-invalid={rangoInvalido}
              />
              {rangoInvalido && <FieldError>Debe ser igual o posterior a «Desde».</FieldError>}
            </Field>
            <Field>
              <FieldLabel htmlFor="filtro-estado">Estado</FieldLabel>
              <Select
                value={filters.status || TODOS}
                onValueChange={(value) => params.setFilter('status', value === TODOS ? '' : value)}
              >
                <SelectTrigger id="filtro-estado" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todos</SelectItem>
                  {Object.entries(ESTADO_CITA_LABELS).map(([value, label]) => (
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
          params.activeFilters > 0 ? (
            <EmptyState
              icon={CalendarSearchIcon}
              title="Sin resultados"
              description="Ninguna cita coincide con los filtros."
              action={
                <Button variant="outline" onClick={() => params.clearFilters()}>
                  <FilterXIcon />
                  Quitar filtros
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={CalendarX2Icon}
              title="Aún no hay citas registradas"
              description={canManage ? 'Agende la primera cita con el botón «Nueva cita».' : undefined}
            />
          )
        }
        rowActions={(cita) => (
          <>
            <TableActionButton label="Más información" icon={EyeIcon} onClick={() => setSelected(cita)} />
            {canManage && cita.estado === 'programada' && (
              <TableActionButton
                label="Reprogramar"
                icon={CalendarClockIcon}
                to={`/appointments/${cita.id}/edit`}
                state={{ from }}
              />
            )}
          </>
        )}
        mobileRow={(c) => (
          <>
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 truncate font-medium">
                {c.patient.apellidos} {c.patient.nombres}
                {c.patient.deleted_at && <DeletedPatientBadge className="ml-1.5" />}
              </p>
              <AppointmentStatusBadge estado={c.estado} className="shrink-0" />
            </div>
            <p className="text-sm text-muted-foreground tabular-nums">
              {formatDate(c.fecha)} · {c.hora_inicio}–{c.hora_fin}
            </p>
            {c.motivo && <p className="truncate text-sm text-muted-foreground">{c.motivo}</p>}
          </>
        )}
      />

      <AppointmentSheet appointment={selected} onClose={() => setSelected(null)} from={from} />
    </>
  )
}
