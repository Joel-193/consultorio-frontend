import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { BanknoteIcon, ClockIcon, FileDownIcon, LandmarkIcon, WalletIcon } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { nowInZone } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { openPdf } from '@/lib/open-pdf'
import { cn } from '@/lib/utils'
import type { IncomeReport, IncomeRow, PeriodoReporte } from '@/types/report'
import { useIncomeReport, type IncomeReportParams } from './api'
import { IncomeBars } from './IncomeBars'
import { ReportsTabs } from './ReportsTabs'
import { StatTile } from './StatTile'

const MESES = Array.from({ length: 12 }, (_, i) => format(new Date(2026, i, 1), 'MMMM', { locale: es }))
/** Años que se pueden elegir: el actual y los cuatro anteriores. */
const AÑOS_ATRAS = 4

/** Lee el período de la URL y lo corrige si no es válido o aún no empieza (por defecto: el mes actual). */
function useReportParams(): [IncomeReportParams, (next: IncomeReportParams) => void, boolean, (hide: boolean) => void] {
  const [params, setParams] = useSearchParams()
  /** Por defecto se ocultan los períodos sin movimientos; `todos=1` los muestra. */
  const hideEmpty = params.get('todos') !== '1'
  const [anioHoy, mesHoy] = nowInZone().date.split('-').map(Number)
  const period: PeriodoReporte = params.get('period') === 'year' ? 'year' : 'month'
  const yearParam = Number(params.get('year'))
  const year = yearParam >= anioHoy - AÑOS_ATRAS && yearParam <= anioHoy ? yearParam : anioHoy
  const monthParam = Number(params.get('month'))
  const maxMonth = year === anioHoy ? mesHoy : 12
  const month = monthParam >= 1 && monthParam <= maxMonth ? monthParam : year === anioHoy ? mesHoy : 12

  const current: IncomeReportParams = period === 'year' ? { period, year } : { period, year, month }
  const write = (next: IncomeReportParams, hide: boolean) =>
    setParams(
      {
        ...(next.period === 'year' ? { period: 'year', year: String(next.year) } : { period: 'month', year: String(next.year), month: String(next.month) }),
        ...(hide ? {} : { todos: '1' }),
      },
      { replace: true },
    )

  return [current, (next) => write(next, hideEmpty), hideEmpty, (hide) => write(current, hide)]
}

/** `/reports/income` — reporte de ingresos del mes (por día) o del año (por mes), con PDF. */
export function IncomeReportPage() {
  const [params, setParams, hideEmpty, setHideEmpty] = useReportParams()
  const query = useIncomeReport(params)
  const data = query.data
  const [anioHoy, mesHoy] = nowInZone().date.split('-').map(Number)
  const años = Array.from({ length: AÑOS_ATRAS + 1 }, (_, i) => anioHoy - i)

  const cambiarAño = (year: number) =>
    setParams(params.period === 'year' ? { period: 'year', year } : { period: 'month', year, month: Math.min(params.month ?? 12, year === anioHoy ? mesHoy : 12) })

  return (
    <>
      <PageHeader
        title="Reporte de ingresos"
        description="Lo cobrado por día o por mes, por forma de pago y por servicio. Las transferencias por confirmar y los anulados no suman."
        actions={<ReportsTabs />}
      />

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <Label htmlFor="reporte-periodo">Período</Label>
          <Select
            value={params.period}
            onValueChange={(value) =>
              setParams(value === 'year' ? { period: 'year', year: params.year } : { period: 'month', year: params.year, month: params.year === anioHoy ? mesHoy : 12 })
            }
          >
            <SelectTrigger id="reporte-periodo" className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="month">Mensual</SelectItem>
              <SelectItem value="year">Anual</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {params.period === 'month' && (
          <div className="space-y-1.5">
            <Label htmlFor="reporte-mes">Mes</Label>
            <Select value={String(params.month)} onValueChange={(value) => setParams({ ...params, month: Number(value) })}>
              <SelectTrigger id="reporte-mes" className="w-36 capitalize">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MESES.map((nombre, i) => (
                  <SelectItem key={nombre} value={String(i + 1)} disabled={params.year === anioHoy && i + 1 > mesHoy} className="capitalize">
                    {nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="reporte-anio">Año</Label>
          <Select value={String(params.year)} onValueChange={(value) => cambiarAño(Number(value))}>
            <SelectTrigger id="reporte-anio" className="w-24">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {años.map((año) => (
                <SelectItem key={año} value={String(año)}>
                  {año}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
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
const COLUMNA_FIJA = 'max-md:sticky max-md:left-0 max-md:z-1 max-md:bg-background'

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
            <div className="min-w-0 rounded-lg border xl:col-span-2">
              <Table containerClassName="rounded-lg md:overflow-visible">
                <TableHeader className="[&_th]:bg-background md:[&_th]:sticky md:[&_th]:top-23 md:[&_th]:z-10">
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
