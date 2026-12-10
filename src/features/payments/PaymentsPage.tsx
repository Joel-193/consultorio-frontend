import { FilterXIcon, PlusIcon, ReceiptIcon, SearchIcon, SearchXIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { DataTable } from '@/components/data-table/DataTable'
import { DebouncedInput } from '@/components/data-table/DebouncedInput'
import { columnHelper, sortToState, stateToSort } from '@/components/data-table/features'
import { useTableParams } from '@/components/data-table/use-table-params'
import { EmptyState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DeletedPatientBadge } from '@/features/appointments/status'
import { formatDateTime } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { ESTADO_PAGO_LABELS, METODO_PAGO_LABELS, type Payment } from '@/types/payment'
import { PAYMENT_FILTERS, PAYMENT_SORTABLE, usePayments } from './api'
import { PaymentActions } from './PaymentActions'
import { PaymentSheet, type PaymentDefaults } from './PaymentSheet'
import { PaymentsTabs } from './PaymentsTabs'
import { PaymentMethodText, PaymentStatus, PaymentStatusBadge } from './status'
import { voidDetail } from './void-detail'
import { VoidPaymentDialog } from './VoidPaymentDialog'

const col = columnHelper<Payment>()
const sortable = (id: string) => (PAYMENT_SORTABLE as readonly string[]).includes(id)

/** Paciente: nombre y n.º de historia (o «Eliminado»). */
function PatientCell({ payment }: { payment: Payment }) {
  return (
    <span className="mx-auto block max-w-56 whitespace-normal">
      <span className="font-medium">{payment.patient.nombre_completo}</span>
      <span className="block text-xs text-muted-foreground">
        {payment.patient.numero_historia}
        {payment.patient.deleted_at && <DeletedPatientBadge className="ml-1.5" />}
      </span>
    </span>
  )
}

/** Columnas de la tabla. El id coincide con el nombre que usa la API para ordenar. */
const columns = col.columns([
  col.accessor('numero_recibo', {
    header: 'Recibo',
    enableSorting: sortable('numero_recibo'),
    enableHiding: false,
    cell: (info) => <span className="font-mono tabular-nums">{info.getValue()}</span>,
  }),
  col.accessor('fecha_pago', {
    header: 'Fecha',
    enableSorting: sortable('fecha_pago'),
    cell: (info) => <span className="tabular-nums">{formatDateTime(info.getValue())}</span>,
  }),
  col.accessor((p) => p.patient.nombre_completo, {
    id: 'paciente',
    header: 'Paciente',
    enableSorting: false,
    cell: ({ row }) => <PatientCell payment={row.original} />,
  }),
  col.accessor((p) => p.service.nombre, {
    id: 'servicio',
    header: 'Servicio',
    enableSorting: false,
  }),
  col.accessor('metodo_pago', {
    header: 'Forma de pago',
    enableSorting: false,
    cell: ({ row }) => <PaymentMethodText payment={row.original} />,
  }),
  col.accessor('monto', {
    header: 'Monto',
    enableSorting: sortable('monto'),
    cell: (info) => <span className="font-medium tabular-nums">{formatMoney(info.getValue())}</span>,
  }),
  col.accessor('estado', {
    header: 'Estado',
    enableSorting: false,
    cell: ({ row }) => <PaymentStatus payment={row.original} />,
  }),
  col.accessor((p) => p.registrado_por.nombre, {
    id: 'registrado_por',
    header: 'Registró',
    enableSorting: false,
  }),
])

const HIDDEN_BY_DEFAULT = { registrado_por: false }
const TODOS = 'todos'
const COLUMN_FILTERS = ['estado', 'metodo_pago', 'from', 'to'] as const

/** `/payments`: la lista de pagos es solo de la secretaria; el admin va directo al cierre de caja (solo totales). */
export function PaymentsIndex() {
  const { user } = useAuth()
  if (!can.viewPaymentList(user?.rol)) return <Navigate to="/payments/cash-closing" replace />
  return <PaymentsPage />
}

/** `/payments` — pagos de los pacientes (secretaria gestiona; admin solo lee). */
export function PaymentsPage() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const params = useTableParams(PAYMENT_FILTERS)
  const { filters, page, perPage, sort } = params
  // Un rango al revés no se envía (la API respondería 422); se avisa bajo el campo.
  const rangoInvalido = !!filters.from && !!filters.to && filters.to < filters.from
  const query = usePayments({ filters: rangoInvalido ? { ...filters, to: '' } : filters, sort, page, perPage })
  const meta = query.data?.meta
  const manage = can.managePayments(user?.rol)
  // «Registrar pago» desde una cita atendida de la agenda: abre el formulario con el paciente y la cita.
  const cobrar = (location.state as { cobrar?: PaymentDefaults } | null)?.cobrar
  const [sheet, setSheet] = useState<{ defaults?: PaymentDefaults } | null>(() =>
    cobrar && manage ? { defaults: cobrar } : null,
  )
  const [voiding, setVoiding] = useState<Payment | null>(null)

  // Se quita el aviso del historial para que «Atrás» o recargar no vuelvan a abrir el formulario.
  useEffect(() => {
    if (cobrar) void navigate(location.pathname + location.search, { replace: true, state: null })
  }, [cobrar, navigate, location.pathname, location.search])

  const lastPage = meta?.last_page
  const { setPage } = params
  useEffect(() => {
    if (lastPage && page > lastPage) setPage(lastPage)
  }, [lastPage, page, setPage])

  const filtering = params.activeFilters > 0

  return (
    <>
      <PageHeader
        title="Pagos"
        description={
          manage
            ? 'Registre cobros en efectivo o por transferencia, confirme las transferencias y emita recibos.'
            : 'Consulte los pagos registrados y sus recibos.'
        }
        actions={
          <>
            <PaymentsTabs />
            {manage && (
              <Button onClick={() => setSheet({})}>
                <PlusIcon />
                Registrar pago
              </Button>
            )}
          </>
        }
      />

      <DataTable
        id="pagos"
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
            placeholder="Buscar por paciente, cédula, historia o n.º de recibo…"
            aria-label="Buscar pago"
            className="h-9"
          />
        }
        activeFilters={COLUMN_FILTERS.filter((key) => filters[key]).length}
        onClearFilters={() => params.clearFilters(COLUMN_FILTERS)}
        filters={
          <>
            <Field>
              <FieldLabel htmlFor="filtro-estado">Estado</FieldLabel>
              <Select
                value={filters.estado || TODOS}
                onValueChange={(value) => params.setFilter('estado', value === TODOS ? '' : value)}
              >
                <SelectTrigger id="filtro-estado" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todos</SelectItem>
                  {Object.entries(ESTADO_PAGO_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="filtro-metodo">Forma de pago</FieldLabel>
              <Select
                value={filters.metodo_pago || TODOS}
                onValueChange={(value) => params.setFilter('metodo_pago', value === TODOS ? '' : value)}
              >
                <SelectTrigger id="filtro-metodo" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TODOS}>Todas</SelectItem>
                  {Object.entries(METODO_PAGO_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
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
                aria-invalid={rangoInvalido}
                onChange={(e) => params.setFilter('to', e.target.value)}
              />
              {rangoInvalido && <FieldError>Debe ser igual o posterior a «Desde».</FieldError>}
            </Field>
          </>
        }
        empty={
          filtering ? (
            <EmptyState
              icon={SearchXIcon}
              title="Sin resultados"
              description="Ningún pago coincide con la búsqueda o los filtros."
              action={
                <Button variant="outline" onClick={() => params.clearFilters()}>
                  <FilterXIcon />
                  Quitar búsqueda y filtros
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={ReceiptIcon}
              title="Aún no hay pagos"
              description={manage ? 'Registre el primer cobro con el botón «Registrar pago».' : 'La secretaria registra los cobros.'}
            />
          )
        }
        rowActions={(payment) => <PaymentActions payment={payment} onVoid={setVoiding} />}
        mobileRow={(p) => (
          <div className="min-w-0 space-y-1">
            <p className="flex items-center justify-between gap-2">
              <span className="font-mono text-sm tabular-nums">N.º {p.numero_recibo}</span>
              <PaymentStatusBadge estado={p.estado} />
            </p>
            <p className="truncate font-medium">{p.patient.nombre_completo}</p>
            <p className="text-sm text-muted-foreground">
              {p.service.nombre} · <span className="font-medium text-foreground tabular-nums">{formatMoney(p.monto)}</span>
            </p>
            <p className="text-sm text-muted-foreground">
              {formatDateTime(p.fecha_pago)} · {METODO_PAGO_LABELS[p.metodo_pago]}
              {p.referencia ? ` · Ref. ${p.referencia}` : ''}
            </p>
            {voidDetail(p) && <p className="text-sm text-destructive">{voidDetail(p)}</p>}
          </div>
        )}
      />

      <PaymentSheet open={sheet !== null} defaults={sheet?.defaults} onClose={() => setSheet(null)} />
      <VoidPaymentDialog payment={voiding} onClose={() => setVoiding(null)} />
    </>
  )
}
