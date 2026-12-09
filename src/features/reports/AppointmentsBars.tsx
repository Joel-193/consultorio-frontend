import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'

/** Mismos colores que la agenda y las citas (tokens `--cita-*`). */
const config = {
  atendidas: { label: 'Atendidas', color: 'var(--cita-atendida)' },
  programadas: { label: 'Programadas', color: 'var(--cita-programada)' },
  no_asistio: { label: 'No asistió', color: 'var(--cita-no-asistio)' },
  canceladas: { label: 'Canceladas', color: 'var(--cita-cancelada)' },
} satisfies ChartConfig

export interface AppointmentsPoint {
  /** Texto del eje (`03`, `nov`). */
  etiqueta: string
  /** Texto del tooltip (`lunes 03/11`, `noviembre 2026`). */
  detalle: string
  atendidas: number
  programadas: number
  no_asistio: number
  canceladas: number
}

/** Barras apiladas de citas por período y estado, con leyenda. La tabla de abajo trae los mismos números. */
export function AppointmentsBars({ data, label }: { data: AppointmentsPoint[]; label: string }) {
  return (
    <ChartContainer config={config} className="aspect-auto h-60 w-full" role="img" aria-label={label}>
      <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} strokeOpacity={0.5} />
        <XAxis dataKey="etiqueta" tickLine={false} axisLine={false} tickMargin={6} interval="preserveStartEnd" minTickGap={8} />
        <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
          content={
            <ChartTooltipContent
              labelFormatter={(_, payload) => (payload?.[0]?.payload as AppointmentsPoint | undefined)?.detalle}
              formatter={(value, name) => (
                <span className="flex w-full items-center justify-between gap-4">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <span className="size-2.5 rounded-xs" style={{ background: `var(--color-${String(name)})` }} />
                    {config[name as keyof typeof config]?.label}
                  </span>
                  <span className="font-medium tabular-nums">{Number(value)}</span>
                </span>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="atendidas" stackId="c" fill="var(--color-atendidas)" maxBarSize={48} />
        <Bar dataKey="programadas" stackId="c" fill="var(--color-programadas)" maxBarSize={48} />
        <Bar dataKey="no_asistio" stackId="c" fill="var(--color-no_asistio)" maxBarSize={48} />
        <Bar dataKey="canceladas" stackId="c" fill="var(--color-canceladas)" radius={[4, 4, 0, 0]} maxBarSize={48} />
      </BarChart>
    </ChartContainer>
  )
}
