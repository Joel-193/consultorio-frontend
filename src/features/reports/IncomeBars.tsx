import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'

const config = {
  total_cobrado: { label: 'Total cobrado', color: 'var(--chart-1)' },
} satisfies ChartConfig

export interface IncomePoint {
  /** Texto del eje (`03`, `nov`). */
  etiqueta: string
  /** Texto del tooltip (`lunes 03/11`, `noviembre 2026`). */
  detalle: string
  total_cobrado: number
}

const compacto = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 })

/**
 * Barras del total cobrado por período: una sola serie (el título la nombra, sin leyenda), cuadrícula tenue
 * y tooltip con el monto exacto. La tabla de abajo tiene los mismos datos para quien no ve el gráfico.
 */
export function IncomeBars({
  data,
  className,
  label,
  valueLabel = 'Total cobrado',
  format = formatMoney,
}: {
  data: IncomePoint[]
  className?: string
  label: string
  /** Nombre del valor en el tooltip (por defecto, dinero cobrado). */
  valueLabel?: string
  format?: (value: number) => string
}) {
  const esDinero = format === formatMoney
  return (
    <ChartContainer config={config} className={cn('aspect-auto h-56 w-full', className)} role="img" aria-label={label}>
      <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} strokeOpacity={0.5} />
        <XAxis dataKey="etiqueta" tickLine={false} axisLine={false} tickMargin={6} interval="preserveStartEnd" minTickGap={8} />
        <YAxis tickLine={false} axisLine={false} width={esDinero ? 56 : 32} allowDecimals={esDinero} tickFormatter={(v: number) => (esDinero ? compacto.format(v) : String(v))} />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => (payload?.[0]?.payload as IncomePoint | undefined)?.detalle}
              formatter={(value) => (
                <span className="flex w-full justify-between gap-4">
                  <span className="text-muted-foreground">{valueLabel}</span>
                  <span className="font-medium tabular-nums">{format(Number(value))}</span>
                </span>
              )}
            />
          }
        />
        <Bar dataKey="total_cobrado" fill="var(--color-total_cobrado)" radius={[4, 4, 0, 0]} maxBarSize={48} />
      </BarChart>
    </ChartContainer>
  )
}
