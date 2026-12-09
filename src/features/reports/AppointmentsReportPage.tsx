import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { CalendarCheckIcon, CalendarDaysIcon, FileDownIcon, PercentIcon, UserXIcon } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { openPdf } from '@/lib/open-pdf'
import { cn } from '@/lib/utils'
import type { AppointmentsReport } from '@/types/report'
import { useAppointmentsReport } from './api'
import { AppointmentsBars } from './AppointmentsBars'
import { formatRate, plural } from './format'
import { ReportPeriodFields } from './ReportPeriod'
import { useReportPeriod } from './report-period'
import { ReportsTabs } from './ReportsTabs'
import { StatTile } from './StatTile'

/** Primera columna fija en el móvil (scroll horizontal); en PC caben todas y el encabezado queda fijo. */
const COLUMNA_FIJA = 'max-md:sticky max-md:left-0 max-md:z-1 max-md:bg-card'

/** `/reports/appointments` — citas por día o mes, por estado y por tipo de consulta, con tasa de inasistencia (RF23). */
export function AppointmentsReportPage() {
  // Las citas se agendan por adelantado: se admiten los meses que aún no llegan del año actual.
  const [params, setParams] = useReportPeriod(true)
  const [search, setSearch] = useSearchParams()
  /** Por defecto se ocultan los períodos sin citas; `todos=1` los muestra. */
  const hideEmpty = search.get('todos') !== '1'
  const setHideEmpty = (hide: boolean) =>
    setSearch(
      (current) => {
        const next = new URLSearchParams(current)
        if (hide) next.delete('todos')
        else next.set('todos', '1')
        return next
      },
      { replace: true },
    )
  const query = useAppointmentsReport(params)
  const data = query.data

  return (
    <>
      <PageHeader
        title="Reporte de citas"
        description="Citas por día o por mes, por estado y por tipo de consulta, con la tasa de inasistencia. Solo totales."
        actions={<ReportsTabs />}
      />

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <ReportPeriodFields value={params} onChange={setParams} futureMonths />
        <div className="flex h-8 items-center gap-2 sm:ml-auto">
          <Switch id="ocultar-vacios" checked={hideEmpty} onCheckedChange={setHideEmpty} />
          <Label htmlFor="ocultar-vacios" className="font-normal">
            Ocultar {params.period === 'month' ? 'días' : 'meses'} sin citas
          </Label>
        </div>
        <Button
          variant="outline"
          disabled={!data}
          onClick={() => void openPdf('/reports/appointments/pdf', { ...params, sin_vacios: hideEmpty ? 1 : undefined }, 'No se pudo abrir el reporte.')}
        >
          <FileDownIcon />
          Descargar PDF
        </Button>
      </div>

      {query.isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
          <Skeleton className="h-72" />
        </div>
      ) : query.error && !data ? (
        <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
      ) : data ? (
        <ReportContent data={data} stale={query.isPlaceholderData} hideEmpty={hideEmpty} />
      ) : null}
    </>
  )
}

function ReportContent({ data, stale, hideEmpty }: { data: AppointmentsReport; stale: boolean; hideEmpty: boolean }) {
  const porDia = data.agrupacion === 'dia'
  const t = data.totales
  const titulo = porDia ? format(parseISO(data.desde), "MMMM 'de' yyyy", { locale: es }) : `${data.anio}`
  const etiqueta = (periodo: string) => (porDia ? format(parseISO(periodo), 'EEE dd/MM', { locale: es }) : format(parseISO(periodo), 'MMMM', { locale: es }))
  // El gráfico siempre muestra todos los períodos (es una línea de tiempo); el filtro es solo de la tabla.
  const filas = hideEmpty ? data.filas.filter((row) => row.total > 0) : data.filas

  return (
    <div className={cn('space-y-4 transition-opacity', stale && 'opacity-60')}>
      <section aria-label="Totales del período" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Citas del período" icon={CalendarDaysIcon} value={t.total} note={plural(t.canceladas, 'cancelada', 'canceladas')} className="border-primary/40" />
        <StatTile label="Atendidas" icon={CalendarCheckIcon} value={t.atendidas} note={`${plural(t.programadas, 'programada', 'programadas')} por atender`} />
        <StatTile label="No asistieron" icon={UserXIcon} value={t.no_asistio} />
        <StatTile
          label="Tasa de inasistencia"
          icon={PercentIcon}
          value={formatRate(t.tasa_inasistencia)}
          note="de las citas ya resueltas"
          className={cn(t.tasa_inasistencia !== null && t.tasa_inasistencia >= 20 && 'border-warning')}
        />
      </section>

      {t.total === 0 ? (
        <EmptyState icon={CalendarDaysIcon} title="Sin citas en este período" description="No hay citas agendadas en las fechas elegidas." />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="first-letter:uppercase">{porDia ? `Citas por día de ${titulo}` : `Citas por mes de ${titulo}`}</CardTitle>
              <CardDescription>Cada barra suma las citas del {porDia ? 'día' : 'mes'}, separadas por estado. Pase el cursor para ver el detalle.</CardDescription>
            </CardHeader>
            <CardContent>
              <AppointmentsBars
                label={`Gráfico de barras de las citas por ${porDia ? 'día' : 'mes'} y por estado`}
                data={data.filas.map((row) => ({
                  etiqueta: porDia ? format(parseISO(row.periodo), 'dd') : format(parseISO(row.periodo), 'MMM', { locale: es }),
                  detalle: porDia ? format(parseISO(row.periodo), 'EEEE dd/MM/yyyy', { locale: es }) : format(parseISO(row.periodo), 'MMMM yyyy', { locale: es }),
                  atendidas: row.atendidas,
                  programadas: row.programadas,
                  no_asistio: row.no_asistio,
                  canceladas: row.canceladas,
                }))}
              />
            </CardContent>
          </Card>

          <div className="grid gap-4 xl:grid-cols-3">
            <div className="min-w-0 rounded-lg border bg-card xl:col-span-2">
              <Table containerClassName="rounded-lg md:overflow-visible">
                <TableHeader className="[&_th]:bg-card [&_th:first-child]:rounded-tl-lg [&_th:last-child]:rounded-tr-lg md:[&_th]:sticky md:[&_th]:top-23 md:[&_th]:z-10">
                  <TableRow>
                    <TableHead className={cn(COLUMNA_FIJA, 'z-2')}>{porDia ? 'Día' : 'Mes'}</TableHead>
                    <TableHead>Programadas</TableHead>
                    <TableHead>Atendidas</TableHead>
                    <TableHead>No asistió</TableHead>
                    <TableHead>Canceladas</TableHead>
                    <TableHead>Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="tabular-nums">
                  {filas.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-muted-foreground">
                        No hubo citas en este período.
                      </TableCell>
                    </TableRow>
                  )}
                  {filas.map((row) => (
                    <TableRow key={row.periodo} className={cn(row.total === 0 && 'text-muted-foreground')}>
                      <TableCell className={cn(COLUMNA_FIJA, 'capitalize')}>{etiqueta(row.periodo)}</TableCell>
                      <TableCell>{row.programadas}</TableCell>
                      <TableCell>{row.atendidas}</TableCell>
                      <TableCell>{row.no_asistio}</TableCell>
                      <TableCell>{row.canceladas}</TableCell>
                      <TableCell className="font-medium">{row.total}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter className="bg-muted tabular-nums">
                  <TableRow>
                    <TableCell className={cn(COLUMNA_FIJA, 'max-md:bg-muted')}>Total</TableCell>
                    <TableCell>{t.programadas}</TableCell>
                    <TableCell>{t.atendidas}</TableCell>
                    <TableCell>{t.no_asistio}</TableCell>
                    <TableCell>{t.canceladas}</TableCell>
                    <TableCell>{t.total}</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>

            <Card className="self-start">
              <CardHeader>
                <CardTitle>Por tipo de consulta</CardTitle>
                <CardDescription>De mayor a menor número de citas. La inasistencia cuenta solo las resueltas.</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-border text-sm">
                  {data.por_tipo.map((tipo) => (
                    <li key={tipo.tipo_id ?? 'sin-tipo'} className="flex items-baseline justify-between gap-3 py-2">
                      <span className="min-w-0">
                        {tipo.tipo}
                        <span className="block text-xs text-muted-foreground">
                          {plural(tipo.atendidas, 'atendida', 'atendidas')} · {tipo.no_asistio} no asistió · inasistencia {formatRate(tipo.tasa_inasistencia)}
                        </span>
                      </span>
                      <span className="font-medium tabular-nums">{tipo.total}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
