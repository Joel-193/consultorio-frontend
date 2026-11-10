import { memo } from 'react'
import { Line, LineChart, ReferenceLine, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { formatDate } from '@/lib/dates'
import { DIASTOLICA_ALERTA, SISTOLICA_ALERTA, bpDomain, type BpPoint } from './bp-series'

const config = {
  sistolica: { label: 'Sistólica', color: 'var(--chart-1)' },
  diastolica: { label: 'Diastólica', color: 'var(--chart-2)' },
} satisfies ChartConfig

interface BpSparklineProps {
  /** Tendencia de PA de todos los controles, en orden cronológico (`bpSeries`). */
  data: BpPoint[]
  /** Posición en `data` del control de la fila: se resalta con un punto. */
  currentIndex: number
  /** PA de la fila ≥ 140/90: el punto va en rojo. */
  alerta?: boolean
}

interface DotProps {
  cx?: number
  cy?: number
  index?: number
}

/**
 * Mini gráfico de PA (sistólica y diastólica) sin ejes, cuadrícula ni leyenda, con referencias tenues en 140 y 90.
 * Memoizado: con la misma serie, cambiar otra fila de la tabla no lo vuelve a dibujar.
 */
export const BpSparkline = memo(function BpSparkline({ data, currentIndex, alerta = false }: BpSparklineProps) {
  const punto = (serie: keyof typeof config) =>
    function Punto({ cx, cy, index }: DotProps) {
      if (index !== currentIndex || cx === undefined || cy === undefined) return <g key={`${serie}-${index}`} />
      return (
        <circle
          key={`${serie}-${index}`}
          cx={cx}
          cy={cy}
          r={2.5}
          fill={alerta ? 'var(--destructive)' : `var(--color-${serie})`}
          stroke="var(--background)"
          strokeWidth={1}
        />
      )
    }

  return (
    <ChartContainer config={config} className="aspect-auto h-8 w-24 shrink-0" aria-hidden>
      <LineChart data={data} margin={{ top: 4, right: 4, bottom: 4, left: 4 }} accessibilityLayer={false}>
        <YAxis hide domain={bpDomain(data)} />
        <ReferenceLine y={SISTOLICA_ALERTA} stroke="var(--color-sistolica)" strokeOpacity={0.35} strokeDasharray="2 2" />
        <ReferenceLine y={DIASTOLICA_ALERTA} stroke="var(--color-diastolica)" strokeOpacity={0.35} strokeDasharray="2 2" />
        <ChartTooltip
          cursor={false}
          allowEscapeViewBox={{ x: true, y: true }}
          wrapperStyle={{ zIndex: 50 }}
          content={
            <ChartTooltipContent
              className="min-w-36 text-left"
              labelFormatter={(_, payload) => formatDate((payload?.[0]?.payload as BpPoint | undefined)?.fecha)}
              formatter={(value, name) => (
                <div className="flex w-full items-center justify-between gap-3">
                  <span className="text-muted-foreground">{config[name as keyof typeof config].label}</span>
                  <span className="font-mono font-medium text-foreground tabular-nums">{value} mmHg</span>
                </div>
              )}
            />
          }
        />
        <Line
          dataKey="sistolica"
          type="monotone"
          stroke="var(--color-sistolica)"
          strokeWidth={1.5}
          dot={punto('sistolica')}
          activeDot={{ r: 2.5 }}
          isAnimationActive={false}
        />
        <Line
          dataKey="diastolica"
          type="monotone"
          stroke="var(--color-diastolica)"
          strokeWidth={1.5}
          dot={punto('diastolica')}
          activeDot={{ r: 2.5 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartContainer>
  )
})
