import { BanknoteIcon, ChevronLeftIcon, ChevronRightIcon, ClockIcon, LandmarkIcon, ReceiptIcon, RotateCwIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { addDaysApi, formatDateLong, nowInZone } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'
import type { CashSummary, Payment } from '@/types/payment'
import { useCashClosing } from './api'
import { PaymentActions } from './PaymentActions'
import { PaymentsTabs } from './PaymentsTabs'
import { PaymentMethodText, PaymentStatus, PaymentStatusBadge } from './status'
import { voidDetail } from './void-detail'
import { VoidPaymentDialog } from './VoidPaymentDialog'

const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Guayaquil' })

function SummaryCard({
  title,
  summary,
  icon: Icon,
  hint,
  className,
}: {
  title: string
  summary: CashSummary
  icon: typeof BanknoteIcon
  hint: ReactNode
  className?: string
}) {
  return (
    <Card className={cn('gap-2 py-4', className)}>
      <CardContent className="space-y-1 px-4">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Icon className="size-4" aria-hidden />
          {title}
        </p>
        <p className="text-2xl font-semibold tabular-nums">{formatMoney(summary.total)}</p>
        <p className="text-xs text-muted-foreground">
          {summary.cantidad} {summary.cantidad === 1 ? 'pago' : 'pagos'} · {hint}
        </p>
      </CardContent>
    </Card>
  )
}

/** `/payments/cash-closing` — cierre de caja del día (secretaria; admin solo lee). */
export function CashClosingPage() {
  const today = nowInZone().date
  const [params, setParams] = useSearchParams()
  const requested = params.get('date')
  const date = requested && requested <= today ? requested : today
  const query = useCashClosing(date)
  const [voiding, setVoiding] = useState<Payment | null>(null)
  const data = query.data

  const goTo = (next: string) => setParams(next === today ? {} : { date: next }, { replace: true })

  return (
    <>
      <PageHeader
        title="Cierre de caja"
        description="Totales del día por forma de pago. Los pagos anulados se muestran aparte y no suman."
        actions={<PaymentsTabs />}
      />

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <div className="space-y-1.5">
          <Label htmlFor="fecha-cierre">Día</Label>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" aria-label="Día anterior" onClick={() => goTo(addDaysApi(date, -1))}>
              <ChevronLeftIcon />
            </Button>
            <Input
              id="fecha-cierre"
              type="date"
              className="w-auto"
              value={date}
              max={today}
              onChange={(e) => e.target.value && goTo(e.target.value)}
            />
            <Button
              variant="outline"
              size="icon"
              aria-label="Día siguiente"
              disabled={date >= today}
              onClick={() => goTo(addDaysApi(date, 1))}
            >
              <ChevronRightIcon />
            </Button>
          </div>
        </div>
        {date !== today && (
          <Button variant="ghost" onClick={() => goTo(today)}>
            Hoy
          </Button>
        )}
        <Button variant="ghost" className="ml-auto" disabled={query.isFetching} onClick={() => void query.refetch()}>
          <RotateCwIcon className={cn(query.isFetching && 'animate-spin')} />
          Refrescar
        </Button>
      </div>

      <p className="mb-3 text-sm font-medium first-letter:uppercase">{formatDateLong(date)}</p>

      {query.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : query.error && !data ? (
        <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
      ) : data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard title="Efectivo en caja" summary={data.efectivo} icon={BanknoteIcon} hint="debe estar en la caja" className="border-primary/40" />
            <SummaryCard
              title="Transferencias confirmadas"
              summary={data.transferencias_confirmadas}
              icon={LandmarkIcon}
              hint="ya llegaron al banco"
            />
            <SummaryCard
              title="Transferencias por confirmar"
              summary={data.transferencias_pendientes}
              icon={ClockIcon}
              hint="no suman hasta confirmarlas"
              className={cn(data.transferencias_pendientes.cantidad > 0 && 'border-warning')}
            />
            <SummaryCard title="Anulados" summary={data.anulados} icon={ReceiptIcon} hint="no suman" className="text-muted-foreground" />
          </div>

          <div className="my-4 flex flex-wrap items-baseline justify-between gap-2 rounded-lg bg-muted px-4 py-3">
            <span className="text-sm font-medium">Total cobrado (efectivo + transferencias confirmadas)</span>
            <span className="text-2xl font-semibold tabular-nums">{formatMoney(data.total_cobrado)}</span>
          </div>

          {data.pagos.length === 0 ? (
            <EmptyState icon={ReceiptIcon} title="Sin pagos este día" description="No se registró ningún cobro en esta fecha." />
          ) : (
            <DayPayments payments={data.pagos} onVoid={setVoiding} />
          )}
        </>
      ) : null}

      <VoidPaymentDialog payment={voiding} onClose={() => setVoiding(null)} />
    </>
  )
}

/** Pagos del día en orden cronológico (sin paginar: la API los devuelve todos). */
function DayPayments({ payments, onVoid }: { payments: Payment[]; onVoid: (payment: Payment) => void }) {
  const acciones = (p: Payment) => (
    <div className="flex justify-center gap-1">
      <PaymentActions payment={p} onVoid={onVoid} />
    </div>
  )
  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Hora</TableHead>
              <TableHead>Recibo</TableHead>
              <TableHead>Paciente</TableHead>
              <TableHead>Servicio</TableHead>
              <TableHead>Forma de pago</TableHead>
              <TableHead>Monto</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Opciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {payments.map((p) => (
              <TableRow key={p.id} className={cn(p.estado === 'anulado' && 'text-muted-foreground')}>
                <TableCell>{hora(p.fecha_pago)}</TableCell>
                <TableCell className="font-mono">{p.numero_recibo}</TableCell>
                <TableCell>{p.patient.nombre_completo}</TableCell>
                <TableCell>{p.service.nombre}</TableCell>
                <TableCell>
                  <PaymentMethodText payment={p} />
                </TableCell>
                <TableCell className={cn('font-medium', p.estado === 'anulado' && 'line-through')}>{formatMoney(p.monto)}</TableCell>
                <TableCell>
                  <PaymentStatus payment={p} />
                </TableCell>
                <TableCell className="py-1">{acciones(p)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="divide-y divide-border rounded-lg border px-4 md:hidden">
        {payments.map((p) => (
          <li key={p.id} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0 space-y-1 text-sm tabular-nums">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-mono">{p.numero_recibo}</span>
                <span className="text-muted-foreground">{hora(p.fecha_pago)}</span>
                <PaymentStatusBadge estado={p.estado} />
              </p>
              <p className="truncate font-medium">{p.patient.nombre_completo}</p>
              <p className="text-muted-foreground">
                {p.service.nombre} · {formatMoney(p.monto)} · {p.metodo_pago === 'efectivo' ? 'Efectivo' : `Transferencia, ref. ${p.referencia}`}
              </p>
              {voidDetail(p) && <p className="text-destructive">{voidDetail(p)}</p>}
            </div>
            {acciones(p)}
          </li>
        ))}
      </ul>
    </>
  )
}
