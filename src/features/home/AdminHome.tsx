import { ArrowRightIcon, BanknoteIcon, CalendarCheck2Icon, CalendarCheckIcon, CalendarClockIcon, ClockIcon } from 'lucide-react'
import { Link } from 'react-router'
import { ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, formatDateLong, nowInZone } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import { itemsForRol } from '@/layouts/navigation'
import { useAvailabilityReport, useDashboard } from '@/features/reports/api'
import { IncomeBars } from '@/features/reports/IncomeBars'
import { StatTile } from '@/features/reports/StatTile'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import type { User } from '@/types/user'

const horas = (value: number) => `${value.toLocaleString('es-EC', { maximumFractionDigits: 1 })} h`

/**
 * Inicio del administrador: mini resumen del consultorio (cobros, citas de hoy, transferencias por confirmar y
 * disponibilidad del mes), los ingresos de seis meses y accesos compactos a sus módulos.
 */
export function AdminHome({ user }: { user: User }) {
  const [anio, mes] = nowInZone().date.split('-').map(Number)
  const dashboard = useDashboard()
  const disponibilidad = useAvailabilityReport({ period: 'month', year: anio, month: mes })
  const d = dashboard.data
  const a = disponibilidad.data
  const modulos = itemsForRol(user.rol).filter((item) => item.to !== '/')

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4">
      <PageHeader
        title={`Bienvenido(a), ${user.nombre}`}
        description={<span className="first-letter:uppercase">{`Resumen del consultorio · ${formatDateLong(nowInZone().date)}`}</span>}
      />

      {dashboard.error && !d ? (
        <ErrorState message={dashboard.error.message} onRetry={() => void dashboard.refetch()} />
      ) : (
        <>
          <section aria-label="Resumen" className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
            {d ? (
              <>
                <StatTile
                  label={`Cobrado en ${format(parseISO(d.fecha), 'MMMM', { locale: es })}`}
                  icon={BanknoteIcon}
                  value={formatMoney(d.resumen.ingresos_mes)}
                  note={`Hoy: ${formatMoney(d.resumen.ingresos_hoy)}`}
                />
                <StatTile
                  label="Citas de hoy"
                  icon={CalendarCheckIcon}
                  value={d.resumen.citas_hoy}
                  note={`${d.resumen.citas_atendidas_hoy} atendidas · ${d.resumen.citas_programadas_hoy} por atender`}
                />
                <StatTile
                  label="Por confirmar"
                  icon={ClockIcon}
                  value={formatMoney(d.resumen.monto_pendiente)}
                  note={d.resumen.transferencias_pendientes === 1 ? '1 transferencia' : `${d.resumen.transferencias_pendientes} transferencias`}
                  className={cn(d.resumen.transferencias_pendientes > 0 && 'border-warning')}
                />
              </>
            ) : (
              Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-28" />)
            )}
            {a ? (
              <StatTile
                label="Disponibilidad del mes"
                icon={CalendarCheck2Icon}
                value={a.resumen.porcentaje_disponible === null ? '—' : `${a.resumen.porcentaje_disponible.toLocaleString('es-EC')} %`}
                note={`${horas(a.resumen.horas_ausencia + a.resumen.horas_cierre)} perdidas de ${horas(a.resumen.horas_turno)}`}
              />
            ) : (
              <Skeleton className="h-28" />
            )}
          </section>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Ingresos de los últimos seis meses</CardTitle>
                <CardDescription>Total cobrado por mes (efectivo + transferencias confirmadas).</CardDescription>
              </CardHeader>
              <CardContent>
                {d ? (
                  <IncomeBars
                    className="h-52"
                    label="Gráfico de barras del total cobrado en los últimos seis meses"
                    data={d.ingresos_ultimos_meses.map((m) => ({
                      etiqueta: format(parseISO(m.periodo), 'MMM', { locale: es }),
                      detalle: format(parseISO(m.periodo), "MMMM 'de' yyyy", { locale: es }),
                      total_cobrado: m.total_cobrado,
                    }))}
                  />
                ) : (
                  <Skeleton className="h-52" />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Agenda del mes</CardTitle>
                <CardDescription>Horas de atención perdidas y próxima ausencia del médico.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                {a ? (
                  <>
                    <AgendaBar label="Ausencias del médico" value={a.resumen.horas_ausencia} total={a.resumen.horas_turno} className="bg-ausencia" />
                    <AgendaBar label="Cierres del consultorio" value={a.resumen.horas_cierre} total={a.resumen.horas_turno} className="bg-bloqueo" />
                    <p className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2">
                      <CalendarClockIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                      {a.proxima_ausencia ? (
                        <span>
                          <span className="font-medium">Próxima ausencia:</span> {formatDate(a.proxima_ausencia.fecha_inicio)}
                          {a.proxima_ausencia.fecha_fin !== a.proxima_ausencia.fecha_inicio && ` – ${formatDate(a.proxima_ausencia.fecha_fin)}`} ·{' '}
                          {a.proxima_ausencia.motivo}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">No hay ausencias programadas.</span>
                      )}
                    </p>
                    <Link to="/reports/availability" className="inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline">
                      Ver disponibilidad
                      <ArrowRightIcon className="size-4" />
                    </Link>
                  </>
                ) : (
                  <Skeleton className="h-40" />
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <section aria-labelledby="titulo-modulos" className="space-y-2">
        <h3 id="titulo-modulos" className="text-sm font-medium text-muted-foreground">
          Módulos
        </h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {modulos.map(({ to, label, description, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              title={description}
              className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="truncate">{label}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}

/** Barra de horas perdidas sobre el total del horario, con su valor en texto. */
function AgendaBar({ label, value, total, className }: { label: string; value: number; total: number; className: string }) {
  const pct = total > 0 ? (value / total) * 100 : 0
  return (
    <div className="space-y-1">
      <div className="flex justify-between">
        <span className="flex items-center gap-1.5">
          <span className={cn('size-2.5 rounded-xs', className)} aria-hidden />
          {label}
        </span>
        <span className="font-medium tabular-nums">{horas(value)}</span>
      </div>
      <div className="h-2 rounded-full bg-muted" aria-hidden>
        <div className={cn('h-2 rounded-full', className)} style={{ width: value === 0 ? 0 : `max(${pct}%, 0.5rem)` }} />
      </div>
    </div>
  )
}
