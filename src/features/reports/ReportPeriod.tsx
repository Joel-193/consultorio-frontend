import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AÑOS_ATRAS, hoy, type ReportPeriodParams } from './report-period'

const MESES = Array.from({ length: 12 }, (_, i) => format(new Date(2026, i, 1), 'MMMM', { locale: es }))
/** Selectores «Período», «Mes» (solo mensual) y «Año». */
export function ReportPeriodFields({
  value,
  onChange,
  futureMonths = false,
}: {
  value: ReportPeriodParams
  onChange: (next: ReportPeriodParams) => void
  futureMonths?: boolean
}) {
  const [anioHoy, mesHoy] = hoy()
  const años = Array.from({ length: AÑOS_ATRAS + 1 }, (_, i) => anioHoy - i)
  const ultimoMes = (year: number) => (year === anioHoy && !futureMonths ? mesHoy : 12)
  const mesInicial = (year: number) => (year === anioHoy ? mesHoy : 12)

  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="reporte-periodo">Período</Label>
        <Select
          value={value.period}
          onValueChange={(period) =>
            onChange(period === 'year' ? { period: 'year', year: value.year } : { period: 'month', year: value.year, month: mesInicial(value.year) })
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
      {value.period === 'month' && (
        <div className="space-y-1.5">
          <Label htmlFor="reporte-mes">Mes</Label>
          <Select value={String(value.month)} onValueChange={(month) => onChange({ ...value, month: Number(month) })}>
            <SelectTrigger id="reporte-mes" className="w-36 capitalize">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MESES.map((nombre, i) => (
                <SelectItem key={nombre} value={String(i + 1)} disabled={i + 1 > ultimoMes(value.year)} className="capitalize">
                  {nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="reporte-anio">Año</Label>
        <Select
          value={String(value.year)}
          onValueChange={(text) => {
            const year = Number(text)
            onChange(value.period === 'year' ? { period: 'year', year } : { period: 'month', year, month: Math.min(value.month ?? 12, ultimoMes(year)) })
          }}
        >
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
    </>
  )
}
