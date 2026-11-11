import { EyeIcon, PencilIcon, PlusIcon, StethoscopeIcon } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { DataTable } from '@/components/data-table/DataTable'
import { columnHelper } from '@/components/data-table/features'
import { TableActionButton } from '@/components/data-table/TableActionButton'
import { useTableParams } from '@/components/data-table/use-table-params'
import { EmptyState } from '@/components/ListStates'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/dates'
import type { Consultation } from '@/types/clinical'
import { usePatientConsultations } from './api'
import { ConsultationPaymentBadge } from '@/features/payments/status'

const col = columnHelper<Consultation>()

/** La API no admite orden ni filtros en este listado: siempre más recientes primero. */
const columns = col.columns([
  col.accessor('fecha', {
    header: 'Fecha',
    enableSorting: false,
    enableHiding: false,
    cell: (info) => <span className="tabular-nums">{formatDate(info.getValue())}</span>,
  }),
  col.accessor('motivo', {
    header: 'Motivo',
    enableSorting: false,
    cell: (info) => <span className="mx-auto line-clamp-2 max-w-xs">{info.getValue()}</span>,
  }),
  col.accessor('diagnostico', {
    header: 'Diagnóstico',
    enableSorting: false,
    enableHiding: false,
    cell: (info) => <span className="mx-auto line-clamp-2 max-w-xs font-medium">{info.getValue()}</span>,
  }),
  col.accessor('cie10', {
    header: 'CIE-10',
    enableSorting: false,
    cell: (info) => <span className="font-mono text-xs">{info.getValue() ?? '—'}</span>,
  }),
  col.accessor((c) => c.medico.nombre, {
    id: 'medico',
    header: 'Médico',
    enableSorting: false,
  }),
  col.accessor('estado_pago', {
    header: 'Pago',
    enableSorting: false,
    cell: (info) => <ConsultationPaymentBadge estado={info.getValue()} />,
  }),
])

const SIN_FILTROS = [] as const
const SIN_ORDEN = () => {}

interface ConsultationsTabProps {
  patientId: number
  /** false = paciente eliminado: sin "Nueva consulta" ni "Editar". */
  canCreate: boolean
  list?: string
}

/** Pestaña "Consultas" de la ficha (RF12, solo médico). */
export function ConsultationsTab({ patientId, canCreate, list }: ConsultationsTabProps) {
  const { user } = useAuth()
  const location = useLocation()
  const params = useTableParams(SIN_FILTROS)
  const { page, perPage } = params
  const query = usePatientConsultations(patientId, page, perPage)
  const meta = query.data?.meta
  const from = location.pathname + location.search
  const state = { from, list }

  const lastPage = meta?.last_page
  const { setPage } = params
  useEffect(() => {
    if (lastPage && page > lastPage) setPage(lastPage)
  }, [lastPage, page, setPage])

  return (
    <div className="space-y-4">
      {canCreate && (
        <div className="flex justify-end">
          <Button asChild>
            <Link to={`/patients/${patientId}/consultations/new`} state={state}>
              <PlusIcon />
              Nueva consulta
            </Link>
          </Button>
        </div>
      )}
      <DataTable
        id="consultas"
        columns={columns}
        data={query.data?.data}
        getRowId={(c) => String(c.id)}
        meta={meta}
        sorting={[]}
        onSortingChange={SIN_ORDEN}
        perPage={perPage}
        onPerPageChange={params.setPerPage}
        onPageChange={params.setPage}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRefresh={() => void query.refetch()}
        empty={
          <EmptyState
            icon={StethoscopeIcon}
            title="Sin consultas registradas"
            description={canCreate ? 'Registre la primera con «Nueva consulta».' : undefined}
          />
        }
        rowActions={(c) => (
          <>
            <TableActionButton label="Ver consulta" icon={EyeIcon} to={`/consultations/${c.id}`} state={state} />
            {can.editConsultation(user, c) && (
              <TableActionButton
                label="Corregir consulta"
                icon={PencilIcon}
                to={`/consultations/${c.id}/edit`}
                state={state}
              />
            )}
          </>
        )}
        mobileRow={(c) => (
          <>
            <p className="text-sm text-muted-foreground tabular-nums">
              {formatDate(c.fecha)}
              {c.cie10 ? ` · ${c.cie10}` : ''}
            </p>
            <p className="line-clamp-2 font-medium">{c.diagnostico}</p>
            <p className="line-clamp-1 text-sm text-muted-foreground">{c.motivo}</p>
            <ConsultationPaymentBadge estado={c.estado_pago} />
          </>
        )}
      />
    </div>
  )
}
