import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { FileDownIcon, UserPlusIcon, UsersIcon } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate } from '@/lib/dates'
import { openPdf } from '@/lib/open-pdf'
import { cn } from '@/lib/utils'
import { ESTADO_CIVIL_LABELS } from '@/types/patient'
import type { PatientsReport } from '@/types/report'
import { usePatientsReport } from './api'
import { DistributionList } from './DistributionList'
import { plural } from './format'
import { IncomeBars } from './IncomeBars'
import { ReportPeriodFields } from './ReportPeriod'
import { useReportPeriod } from './report-period'
import { ReportsTabs } from './ReportsTabs'
import { StatTile } from './StatTile'

/** Quienes no tienen estado civil registrado. */
const ESTADO_CIVIL = { ...ESTADO_CIVIL_LABELS, sin_dato: 'Sin dato' }

/** Primera columna fija en el móvil (scroll horizontal); en PC caben todas y el encabezado queda fijo. */
const COLUMNA_FIJA = 'max-md:sticky max-md:left-0 max-md:z-1 max-md:bg-card'

/** `/reports/patients` — pacientes registrados por día o mes, total acumulado y su distribución (RF22). */
export function PatientsReportPage() {
  const [params, setParams] = useReportPeriod()
  const [search, setSearch] = useSearchParams()
  /** Por defecto se ocultan los períodos sin altas; `todos=1` los muestra. */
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
  const query = usePatientsReport(params)
  const data = query.data

  return (
    <>
      <PageHeader
        title="Reporte de pacientes"
        description="Pacientes registrados por día o por mes, el total de pacientes activos y su distribución por estado civil y edad. Solo totales."
        actions={<ReportsTabs />}
      />

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <ReportPeriodFields value={params} onChange={setParams} />
        <div className="flex h-8 items-center gap-2 sm:ml-auto">
          <Switch id="ocultar-vacios" checked={hideEmpty} onCheckedChange={setHideEmpty} />
          <Label htmlFor="ocultar-vacios" className="font-normal">
            Ocultar {params.period === 'month' ? 'días' : 'meses'} sin altas
          </Label>
        </div>
        <Button
          variant="outline"
          disabled={!data}
          onClick={() => void openPdf('/reports/patients/pdf', { ...params, sin_vacios: hideEmpty ? 1 : undefined }, 'No se pudo abrir el reporte.')}
        >
          <FileDownIcon />
          Descargar PDF
        </Button>
      </div>

      {query.isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 2 }, (_, i) => (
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

function ReportContent({ data, stale, hideEmpty }: { data: PatientsReport; stale: boolean; hideEmpty: boolean }) {
  const porDia = data.agrupacion === 'dia'
  const t = data.totales
  const titulo = porDia ? format(parseISO(data.desde), "MMMM 'de' yyyy", { locale: es }) : `${data.anio}`
  const etiqueta = (periodo: string) => (porDia ? format(parseISO(periodo), 'EEE dd/MM', { locale: es }) : format(parseISO(periodo), 'MMMM', { locale: es }))
  // El gráfico siempre muestra todos los períodos (es una línea de tiempo); el filtro es solo de la tabla.
  const filas = hideEmpty ? data.filas.filter((row) => row.nuevos > 0) : data.filas

  return (
    <div className={cn('space-y-4 transition-opacity', stale && 'opacity-60')}>
      <section aria-label="Totales del período" className="grid gap-3 sm:grid-cols-2">
        <StatTile label="Pacientes nuevos" icon={UserPlusIcon} value={t.nuevos} note="registrados en el período" className="border-primary/40" />
        <StatTile label="Pacientes activos" icon={UsersIcon} value={t.total_activos} note={`al ${formatDate(data.hasta)}`} />
      </section>

      {t.total_activos === 0 ? (
        <EmptyState icon={UsersIcon} title="Sin pacientes registrados" description="Todavía no hay pacientes activos a la fecha del reporte." />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="first-letter:uppercase">{porDia ? `Altas por día de ${titulo}` : `Altas por mes de ${titulo}`}</CardTitle>
              <CardDescription>Pacientes registrados en cada {porDia ? 'día' : 'mes'}. Pase el cursor sobre una barra para ver el número.</CardDescription>
            </CardHeader>
            <CardContent>
              <IncomeBars
                label={`Gráfico de barras de los pacientes registrados por ${porDia ? 'día' : 'mes'}`}
                valueLabel="Pacientes nuevos"
                format={(value) => String(value)}
                data={data.filas.map((row) => ({
                  etiqueta: porDia ? format(parseISO(row.periodo), 'dd') : format(parseISO(row.periodo), 'MMM', { locale: es }),
                  detalle: porDia ? format(parseISO(row.periodo), 'EEEE dd/MM/yyyy', { locale: es }) : format(parseISO(row.periodo), 'MMMM yyyy', { locale: es }),
                  total_cobrado: row.nuevos,
                }))}
              />
            </CardContent>
          </Card>

          <div className="grid gap-4 xl:grid-cols-3">
            <div className="min-w-0 rounded-lg border bg-card xl:col-span-1">
              <Table containerClassName="rounded-lg md:overflow-visible">
                <TableHeader className="[&_th]:bg-card [&_th:first-child]:rounded-tl-lg [&_th:last-child]:rounded-tr-lg md:[&_th]:sticky md:[&_th]:top-23 md:[&_th]:z-10">
                  <TableRow>
                    <TableHead className={cn(COLUMNA_FIJA, 'z-2')}>{porDia ? 'Día' : 'Mes'}</TableHead>
                    <TableHead>Nuevos</TableHead>
                    <TableHead>Total acumulado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="tabular-nums">
                  {filas.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} className="text-muted-foreground">
                        No se registraron pacientes en este período.
                      </TableCell>
                    </TableRow>
                  )}
                  {filas.map((row) => (
                    <TableRow key={row.periodo} className={cn(row.nuevos === 0 && 'text-muted-foreground')}>
                      <TableCell className={cn(COLUMNA_FIJA, 'capitalize')}>{etiqueta(row.periodo)}</TableCell>
                      <TableCell className="font-medium">{row.nuevos}</TableCell>
                      <TableCell>{row.acumulados}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter className="bg-muted tabular-nums">
                  <TableRow>
                    <TableCell className={cn(COLUMNA_FIJA, 'max-md:bg-muted')}>Total del período</TableCell>
                    <TableCell>{t.nuevos}</TableCell>
                    <TableCell>{t.total_activos}</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>

            <Card className="self-start">
              <CardHeader>
                <CardTitle>Por estado civil</CardTitle>
                <CardDescription>{plural(t.total_activos, 'paciente activo', 'pacientes activos')} al {formatDate(data.hasta)}.</CardDescription>
              </CardHeader>
              <CardContent>
                <DistributionList items={data.por_estado_civil} labels={ESTADO_CIVIL} />
              </CardContent>
            </Card>

            <Card className="self-start">
              <CardHeader>
                <CardTitle>Por rango de edad</CardTitle>
                <CardDescription>Años cumplidos al {formatDate(data.hasta)}.</CardDescription>
              </CardHeader>
              <CardContent>
                <DistributionList items={data.por_edad} labels={{ '0-17': '0 a 17 años', '18-24': '18 a 24 años', '25-34': '25 a 34 años', '35-44': '35 a 44 años', '45-54': '45 a 54 años', '55+': '55 años o más' }} />
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
