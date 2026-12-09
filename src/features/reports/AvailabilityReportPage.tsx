import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { CalendarCheck2Icon, CalendarClockIcon, CalendarXIcon, FileDownIcon, StoreIcon, UserXIcon } from 'lucide-react'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate } from '@/lib/dates'
import { openPdf } from '@/lib/open-pdf'
import { cn } from '@/lib/utils'
import type { AvailabilityBlock, AvailabilityReport } from '@/types/report'
import { useAvailabilityReport } from './api'
import { AvailabilityCalendar, CalendarLegend } from './AvailabilityCalendar'
import { IncomeBars } from './IncomeBars'
import { LostHoursChart } from './LostHoursChart'
import { ReportPeriodFields } from './ReportPeriod'
import { ReportsTabs } from './ReportsTabs'
import { StatTile } from './StatTile'
import { useReportPeriod } from './report-period'

const horas = (value: number) => `${value.toLocaleString('es-EC', { maximumFractionDigits: 1 })} h`

const rangoFechas = (b: Pick<AvailabilityBlock, 'fecha_inicio' | 'fecha_fin'>) =>
  b.fecha_inicio === b.fecha_fin ? formatDate(b.fecha_inicio) : `${formatDate(b.fecha_inicio)} – ${formatDate(b.fecha_fin)}`
const horario = (b: Pick<AvailabilityBlock, 'hora_inicio' | 'hora_fin'>) => (b.hora_inicio ? `${b.hora_inicio} – ${b.hora_fin}` : 'Día completo')

/** `/reports/availability` — horas de atención perdidas por ausencias del médico y cierres (admin y médico). */
export function AvailabilityReportPage() {
  const [params, setParams] = useReportPeriod(true)
  const query = useAvailabilityReport(params)
  const data = query.data

  return (
    <>
      <PageHeader
        title="Disponibilidad de la agenda"
        description="Horas de atención perdidas por ausencias del médico y cierres del consultorio, y las citas que afectaron."
        actions={<ReportsTabs />}
      />

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <ReportPeriodFields value={params} onChange={setParams} futureMonths />
        <Button
          variant="outline"
          className="sm:ml-auto"
          disabled={!data}
          onClick={() => void openPdf('/reports/availability/pdf', { ...params }, 'No se pudo abrir el reporte.')}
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
        <AvailabilityContent data={data} stale={query.isPlaceholderData} />
      ) : null}
    </>
  )
}

function AvailabilityContent({ data, stale }: { data: AvailabilityReport; stale: boolean }) {
  const r = data.resumen
  const porDia = data.agrupacion === 'dia'
  const titulo = porDia ? format(parseISO(data.desde), "MMMM 'de' yyyy", { locale: es }) : String(data.anio)
  const puntos = data.filas.map((f) => ({
    etiqueta: porDia ? format(parseISO(f.periodo), 'dd') : format(parseISO(f.periodo), 'MMM', { locale: es }),
    detalle: porDia ? format(parseISO(f.periodo), 'EEEE dd/MM/yyyy', { locale: es }) : format(parseISO(f.periodo), "MMMM 'de' yyyy", { locale: es }),
    horas_ausencia: f.horas_ausencia,
    horas_cierre: f.horas_cierre,
    citas: f.citas_afectadas,
  }))
  const proxima = data.proxima_ausencia

  return (
    <div className={cn('space-y-4 transition-opacity', stale && 'opacity-60')}>
      <section aria-label="Resumen del período" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Disponibilidad"
          icon={CalendarCheck2Icon}
          value={r.porcentaje_disponible === null ? '—' : `${r.porcentaje_disponible.toLocaleString('es-EC')} %`}
          note={`${horas(r.horas_disponibles)} de ${horas(r.horas_turno)} de atención`}
          className="border-primary/40"
        />
        <StatTile
          label="Ausencias del médico"
          icon={UserXIcon}
          value={horas(r.horas_ausencia)}
          note={r.ausencias === 1 ? '1 ausencia' : `${r.ausencias} ausencias`}
        />
        <StatTile label="Cierres del consultorio" icon={StoreIcon} value={horas(r.horas_cierre)} note={r.cierres === 1 ? '1 cierre' : `${r.cierres} cierres`} />
        <StatTile
          label="Citas afectadas"
          icon={CalendarXIcon}
          value={r.citas_afectadas}
          note="Programadas al registrar el bloqueo"
          className={cn(r.citas_afectadas > 0 && 'border-warning')}
        />
      </section>

      {proxima && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border bg-card px-4 py-3 text-sm">
          <CalendarClockIcon className="size-4 text-muted-foreground" aria-hidden />
          <span className="font-medium">Próxima ausencia:</span>
          <span>
            {rangoFechas(proxima)} · {horario(proxima)} · {proxima.motivo}
          </span>
        </p>
      )}

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="first-letter:uppercase">{porDia ? `Horas perdidas por día de ${titulo}` : `Horas perdidas por mes de ${titulo}`}</CardTitle>
            <CardDescription>Solo cuentan las horas dentro del horario de atención. Pase el cursor sobre una barra para ver el detalle.</CardDescription>
          </CardHeader>
          <CardContent>
            <LostHoursChart data={puntos} label={`Gráfico de barras apiladas de horas perdidas por ${porDia ? 'día' : 'mes'}`} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Citas afectadas</CardTitle>
            <CardDescription>Citas programadas que había al registrar cada ausencia o cierre.</CardDescription>
          </CardHeader>
          <CardContent>
            <IncomeBars
              label={`Gráfico de barras de citas afectadas por ${porDia ? 'día' : 'mes'}`}
              valueLabel="Citas afectadas"
              format={(v) => String(v)}
              data={puntos.map((p) => ({ etiqueta: p.etiqueta, detalle: p.detalle, total_cobrado: p.citas }))}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="first-letter:uppercase">Calendario de {titulo}</CardTitle>
          <CardDescription>Cada cuadro es un día; el color muestra si se perdió atención por un cierre o una ausencia.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <AvailabilityCalendar dias={data.dias} />
          <CalendarLegend />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ausencias y cierres del período</CardTitle>
          <CardDescription>Las horas de cada uno se limitan al período elegido.</CardDescription>
        </CardHeader>
        <CardContent>
          {data.bloqueos.length === 0 ? (
            <EmptyState icon={CalendarCheck2Icon} title="Sin ausencias ni cierres" description="En este período se atendió todo el horario." />
          ) : (
            <BlocksTable bloqueos={data.bloqueos} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function TipoBloqueo({ tipo }: { tipo: AvailabilityBlock['tipo'] }) {
  const ausencia = tipo === 'ausencia_medico'
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className={cn('size-2.5 rounded-xs', ausencia ? 'bg-ausencia' : 'bg-bloqueo')} aria-hidden />
      {ausencia ? 'Ausencia' : 'Cierre'}
    </span>
  )
}

function BlocksTable({ bloqueos }: { bloqueos: AvailabilityBlock[] }) {
  return (
    <>
      <div className="hidden rounded-lg border bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tipo</TableHead>
              <TableHead>Fechas</TableHead>
              <TableHead>Horario</TableHead>
              <TableHead>Motivo</TableHead>
              <TableHead>Horas perdidas</TableHead>
              <TableHead>Citas afectadas</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {bloqueos.map((b) => (
              <TableRow key={b.id}>
                <TableCell>
                  <TipoBloqueo tipo={b.tipo} />
                </TableCell>
                <TableCell>{rangoFechas(b)}</TableCell>
                <TableCell>{horario(b)}</TableCell>
                <TableCell className="max-w-64 truncate" title={b.motivo}>
                  {b.motivo}
                </TableCell>
                <TableCell className="font-medium">{horas(b.horas_perdidas)}</TableCell>
                <TableCell>{b.citas_afectadas}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="divide-y divide-border rounded-lg border bg-card px-4 md:hidden">
        {bloqueos.map((b) => (
          <li key={b.id} className="space-y-1 py-3 text-sm">
            <p className="flex items-center justify-between gap-2">
              <TipoBloqueo tipo={b.tipo} />
              <span className="font-medium tabular-nums">{horas(b.horas_perdidas)}</span>
            </p>
            <p className="tabular-nums">
              {rangoFechas(b)} · {horario(b)}
            </p>
            <p className="text-muted-foreground">
              {b.motivo} · {b.citas_afectadas === 1 ? '1 cita afectada' : `${b.citas_afectadas} citas afectadas`}
            </p>
          </li>
        ))}
      </ul>
    </>
  )
}
