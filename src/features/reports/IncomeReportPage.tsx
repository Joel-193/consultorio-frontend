import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { BanknoteIcon, ClockIcon, FileDownIcon, LandmarkIcon, WalletIcon } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatMoney } from '@/lib/money'
import { openPdf } from '@/lib/open-pdf'
import { cn } from '@/lib/utils'
import type { IncomeReport, IncomeRow } from '@/types/report'
import { useIncomeReport } from './api'
import { IncomeBars } from './IncomeBars'
import { ReportPeriodFields } from './ReportPeriod'
import { useReportPeriod } from './report-period'
import { ReportsTabs } from './ReportsTabs'
import { StatTile } from './StatTile'

/** `/reports/income` — reporte de ingresos del mes (por día) o del año (por mes), con PDF. */
export function IncomeReportPage() {
  const [params, setParams] = useReportPeriod()
  const [search, setSearch] = useSearchParams()
  /** Por defecto se ocultan los períodos sin movimientos; `todos=1` los muestra. */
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
  const query = useIncomeReport(params)
  const data = query.data

  return (
    <>
      <PageHeader
        title="Reporte de ingresos"
        description="Lo cobrado por día o por mes, por forma de pago y por servicio. Las transferencias por confirmar y los anulados no suman."
        actions={<ReportsTabs />}
      />

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <ReportPeriodFields value={params} onChange={setParams} />
        <div className="flex h-8 items-center gap-2 sm:ml-auto">
          <Switch id="ocultar-vacios" checked={hideEmpty} onCheckedChange={setHideEmpty} />
          <Label htmlFor="ocultar-vacios" className="font-normal">
            Ocultar {params.period === 'month' ? 'días' : 'meses'} sin movimientos
          </Label>
        </div>
        <Button
          variant="outline"
          disabled={!data}
          onClick={() => void openPdf('/reports/payments/pdf', { ...params, sin_vacios: hideEmpty ? 1 : undefined }, 'No se pudo abrir el reporte.')}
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

/** Algo se cobró, quedó pendiente o se anuló: el período tiene movimientos (mismo criterio que el PDF). */
const conMovimientos = (row: IncomeRow) =>
  row.efectivo_cantidad + row.transferencias_cantidad + row.pendientes_cantidad + row.anulados_cantidad > 0

/** Primera columna fija en el móvil (scroll horizontal); en PC caben todas y el encabezado queda fijo. */
const COLUMNA_FIJA = 'max-md:sticky max-md:left-0 max-md:z-1 max-md:bg-card'

function ReportContent({ data, stale, hideEmpty }: { data: IncomeReport; stale: boolean; hideEmpty: boolean }) {
  const porDia = data.agrupacion === 'dia'
  const t = data.totales
  const titulo = porDia ? format(parseISO(data.desde), "MMMM 'de' yyyy", { locale: es }) : `${data.anio}`
  const etiqueta = (row: IncomeRow) => (porDia ? format(parseISO(row.periodo), 'EEE dd/MM', { locale: es }) : format(parseISO(row.periodo), 'MMMM', { locale: es }))
  const sinMovimiento = t.total_cobrado === 0 && t.pendientes_cantidad === 0 && t.anulados_cantidad === 0
  // El gráfico siempre muestra todos los períodos (es una línea de tiempo); el filtro es solo de la tabla.
  const filas = hideEmpty ? data.filas.filter(conMovimientos) : data.filas

  return (
    <div className={cn('space-y-4 transition-opacity', stale && 'opacity-60')}>
      <section aria-label="Totales del período" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Total cobrado" icon={WalletIcon} value={formatMoney(t.total_cobrado)} note={`${t.efectivo_cantidad + t.transferencias_cantidad} pagos`} className="border-primary/40" />
        <StatTile label="Efectivo" icon={BanknoteIcon} value={formatMoney(t.efectivo_total)} note={`${t.efectivo_cantidad} pagos`} />
        <StatTile label="Transferencias" icon={LandmarkIcon} value={formatMoney(t.transferencias_total)} note={`${t.transferencias_cantidad} confirmadas`} />
        <StatTile
          label="Por confirmar"
          icon={ClockIcon}
          value={formatMoney(t.pendientes_total)}
          note={`${t.pendientes_cantidad} pendientes · ${t.anulados_cantidad} anulados`}
          className={cn(t.pendientes_cantidad > 0 && 'border-warning')}
        />
      </section>

      {sinMovimiento ? (
        <EmptyState icon={WalletIcon} title="Sin pagos en este período" description="No se registró ningún cobro en las fechas elegidas." />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="first-letter:uppercase">{porDia ? `Ingresos por día de ${titulo}` : `Ingresos por mes de ${titulo}`}</CardTitle>
              <CardDescription>Total cobrado (efectivo + transferencias confirmadas). Pase el cursor sobre una barra para ver el monto.</CardDescription>
            </CardHeader>
            <CardContent>
              <IncomeBars
                label={`Gráfico de barras del total cobrado por ${porDia ? 'día' : 'mes'}`}
                data={data.filas.map((row) => ({
                  etiqueta: porDia ? format(parseISO(row.periodo), 'dd') : format(parseISO(row.periodo), 'MMM', { locale: es }),
                  detalle: porDia ? format(parseISO(row.periodo), "EEEE dd/MM/yyyy", { locale: es }) : format(parseISO(row.periodo), 'MMMM yyyy', { locale: es }),
                  total_cobrado: row.total_cobrado,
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
                    <TableHead>Efectivo</TableHead>
                    <TableHead>Transferencias</TableHead>
                    <TableHead>Por confirmar</TableHead>
                    <TableHead>Anulados</TableHead>
                    <TableHead>Total cobrado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="tabular-nums">
                  {filas.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-muted-foreground">
                        No hubo movimientos en este período.
                      </TableCell>
                    </TableRow>
                  )}
                  {filas.map((row) => {
                    const vacio = !conMovimientos(row)
                    return (
                      <TableRow key={row.periodo} className={cn(vacio && 'text-muted-foreground')}>
                        <TableCell className={cn(COLUMNA_FIJA, 'capitalize')}>{etiqueta(row)}</TableCell>
                        <TableCell>{formatMoney(row.efectivo_total)}</TableCell>
                        <TableCell>{formatMoney(row.transferencias_total)}</TableCell>
                        <TableCell>{formatMoney(row.pendientes_total)}</TableCell>
                        <TableCell>{row.anulados_cantidad}</TableCell>
                        <TableCell className="font-medium">{formatMoney(row.total_cobrado)}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
                <TableFooter className="bg-muted tabular-nums">
                  <TableRow>
                    <TableCell className={cn(COLUMNA_FIJA, 'max-md:bg-muted')}>Total</TableCell>
                    <TableCell>{formatMoney(t.efectivo_total)}</TableCell>
                    <TableCell>{formatMoney(t.transferencias_total)}</TableCell>
                    <TableCell>{formatMoney(t.pendientes_total)}</TableCell>
                    <TableCell>{t.anulados_cantidad}</TableCell>
                    <TableCell>{formatMoney(t.total_cobrado)}</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>

            <Card className="self-start">
              <CardHeader>
                <CardTitle>Por servicio</CardTitle>
                <CardDescription>Solo pagos cobrados.</CardDescription>
              </CardHeader>
              <CardContent>
                {data.por_servicio.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No hay pagos cobrados en este período.</p>
                ) : (
                  <ul className="divide-y divide-border text-sm">
                    {data.por_servicio.map((s) => (
                      <li key={s.service_id} className="flex items-baseline justify-between gap-3 py-2">
                        <span className="min-w-0">
                          {s.servicio}
                          <span className="block text-xs text-muted-foreground">{s.cantidad === 1 ? '1 pago' : `${s.cantidad} pagos`}</span>
                        </span>
                        <span className="font-medium tabular-nums">{formatMoney(s.total)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
