import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'

/** Mismos colores que la agenda: ausencia del doctor y cierre del consultorio. */
const config = {
  horas_ausencia: { label: 'Ausencias del médico', color: 'var(--ausencia)' },
  horas_cierre: { label: 'Cierres del consultorio', color: 'var(--bloqueo)' },
} satisfies ChartConfig

export interface LostHoursPoint {
  etiqueta: string
  detalle: string
  horas_ausencia: number
  horas_cierre: number
}

const horas = (value: number) => `${value.toLocaleString('es-EC', { maximumFractionDigits: 1 })} h`

/** Barras apiladas de horas de atención perdidas por período: ausencias abajo, cierres arriba, con leyenda. */
export function LostHoursChart({ data, label }: { data: LostHoursPoint[]; label: string }) {
  return (
    <ChartContainer config={config} className="aspect-auto h-60 w-full" role="img" aria-label={label}>
      <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} strokeOpacity={0.5} />
        <XAxis dataKey="etiqueta" tickLine={false} axisLine={false} tickMargin={6} interval="preserveStartEnd" minTickGap={8} />
        <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} tickFormatter={(v: number) => `${v} h`} />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => (payload?.[0]?.payload as LostHoursPoint | undefined)?.detalle}
              formatter={(value, name) => (
                <span className="flex w-full items-center justify-between gap-4">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <span className="size-2.5 rounded-xs" style={{ background: `var(--color-${String(name)})` }} />
                    {config[name as keyof typeof config]?.label}
                  </span>
                  <span className="font-medium tabular-nums">{horas(Number(value))}</span>
                </span>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="horas_ausencia" stackId="h" fill="var(--color-horas_ausencia)" maxBarSize={48} />
        <Bar dataKey="horas_cierre" stackId="h" fill="var(--color-horas_cierre)" radius={[4, 4, 0, 0]} maxBarSize={48} />
      </BarChart>
    </ChartContainer>
  )
}
