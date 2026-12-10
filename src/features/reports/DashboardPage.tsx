import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { BanknoteIcon, CalendarCheckIcon, ClockIcon, UsersIcon, WalletIcon } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '@/auth/useAuth'
import { can } from '@/auth/permissions'
import { ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateLong } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { ESTADO_CITA_LABELS, type EstadoCita } from '@/types/appointment'
import type { Dashboard } from '@/types/report'
import { useDashboard } from './api'
import { IncomeBars } from './IncomeBars'
import { ReportsTabs } from './ReportsTabs'
import { StatTile } from './StatTile'

/** Mismo color que en la agenda: el estado se reconoce igual en todo el sistema (y siempre va con su nombre). */
const BARRA_ESTADO: Record<EstadoCita, string> = {
  programada: 'bg-cita-programada',
  atendida: 'bg-cita-atendida',
  no_asistio: 'bg-cita-no-asistio',
  cancelada: 'bg-cita-cancelada',
}

const mesLargo = (iso: string) => format(parseISO(iso), "MMMM 'de' yyyy", { locale: es })

/** `/reports`: el resumen con montos es para admin y médico; la secretaria ve los reportes sin dinero. */
export function DashboardPage() {
  const { user } = useAuth()
  if (!can.viewIncome(user?.rol)) return <ReportsWithoutMoney />
  return <MoneyDashboardPage />
}

/** Reportes de la secretaria: pacientes y citas (sin ingresos, sin el resumen con montos). */
function ReportsWithoutMoney() {
  return (
    <>
      <PageHeader title="Reportes" description="Pacientes y citas por período." actions={<ReportsTabs />} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Link to="/reports/patients" className="rounded-lg border bg-card p-4 hover:bg-muted">
          <span className="font-medium">Pacientes</span>
          <span className="block text-sm text-muted-foreground">Altas por período, total y distribución.</span>
        </Link>
        <Link to="/reports/appointments" className="rounded-lg border bg-card p-4 hover:bg-muted">
          <span className="font-medium">Citas</span>
          <span className="block text-sm text-muted-foreground">Citas por período, estado y tipo de consulta.</span>
        </Link>
      </div>
    </>
  )
}

/** Resumen del consultorio con montos (admin y médico; solo totales, sin datos de pacientes). */
function MoneyDashboardPage() {
  const query = useDashboard()
  const data = query.data

  return (
    <>
      <PageHeader
        title="Reportes"
        description={data ? <span className="first-letter:uppercase">{`Resumen del ${formatDateLong(data.fecha)}`}</span> : 'Resumen del consultorio.'}
        actions={<ReportsTabs />}
      />

      {query.isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-72" />
            <Skeleton className="h-72" />
          </div>
        </div>
      ) : query.error && !data ? (
        <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
      ) : data ? (
        <DashboardContent data={data} />
      ) : null}
    </>
  )
}

function DashboardContent({ data }: { data: Dashboard }) {
  const r = data.resumen
  const mesActual = mesLargo(data.fecha)
  const totalCitasMes = data.citas_por_estado_mes.reduce((sum, e) => sum + e.cantidad, 0)
  const maxEstado = Math.max(1, ...data.citas_por_estado_mes.map((e) => e.cantidad))

  return (
    <div className="space-y-4">
      <section aria-label="Resumen de hoy" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Citas de hoy"
          icon={CalendarCheckIcon}
          value={r.citas_hoy}
          note={`${r.citas_atendidas_hoy} atendidas · ${r.citas_programadas_hoy} por atender`}
        />
        <StatTile label="Cobrado hoy" icon={BanknoteIcon} value={formatMoney(r.ingresos_hoy)} note="Efectivo + transferencias confirmadas" />
        <StatTile label={`Cobrado en ${format(parseISO(data.fecha), 'MMMM', { locale: es })}`} icon={WalletIcon} value={formatMoney(r.ingresos_mes)} note="Del 1 hasta hoy" />
        <StatTile
          label="Transferencias por confirmar"
          icon={ClockIcon}
          value={formatMoney(r.monto_pendiente)}
          note={r.transferencias_pendientes === 1 ? '1 transferencia, de cualquier día' : `${r.transferencias_pendientes} transferencias, de cualquier día`}
          className={cn(r.transferencias_pendientes > 0 && 'border-warning')}
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Ingresos de los últimos seis meses</CardTitle>
            <CardDescription>
              Total cobrado por mes.{' '}
              <Link to="/reports/income" className="underline underline-offset-4 hover:text-foreground">
                Ver el detalle
              </Link>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <IncomeBars
              label="Gráfico de barras del total cobrado en los últimos seis meses"
              data={data.ingresos_ultimos_meses.map((m) => ({
                etiqueta: format(parseISO(m.periodo), 'MMM', { locale: es }),
                detalle: mesLargo(m.periodo),
                total_cobrado: m.total_cobrado,
              }))}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="first-letter:uppercase">Citas de {mesActual}</CardTitle>
            <CardDescription>
              {totalCitasMes === 1 ? '1 cita en el mes' : `${totalCitasMes} citas en el mes`}, por estado.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {data.citas_por_estado_mes.map(({ estado, cantidad }) => (
                <li key={estado} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>{ESTADO_CITA_LABELS[estado]}</span>
                    <span className="font-medium tabular-nums">{cantidad}</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted" aria-hidden>
                    <div
                      className={cn('h-2 rounded-full', BARRA_ESTADO[estado])}
                      style={{ width: cantidad === 0 ? 0 : `max(${(cantidad / maxEstado) * 100}%, 0.5rem)` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex items-center gap-3 rounded-lg bg-muted px-3 py-2 text-sm">
              <UsersIcon className="size-4 text-muted-foreground" aria-hidden />
              <span>
                <span className="font-medium tabular-nums">{r.pacientes_activos}</span> pacientes activos ·{' '}
                <span className="font-medium tabular-nums">{r.pacientes_nuevos_mes}</span> {r.pacientes_nuevos_mes === 1 ? 'nuevo' : 'nuevos'} este mes
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
