import { CircleAlertIcon, EyeIcon, PencilIcon } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { TableActionButton } from '@/components/data-table/TableActionButton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate } from '@/lib/dates'
import type { PrenatalControl } from '@/types/pregnancy'
import { bpSeries } from './bp-series'
import { BpSparkline } from './BpSparkline'
import { controlAlerts } from './control-schema'

interface ControlsTableProps {
  controls: PrenatalControl[]
  /** Muestra «Corregir control». */
  canEdit: boolean
  onEdit: (control: PrenatalControl) => void
  /** `state` de los enlaces a la consulta (volver a la ficha). */
  linkState?: unknown
}

const num = (n: number | null, unidad = '') => (n === null ? '—' : `${n.toLocaleString('es-EC')}${unidad}`)
const siNo = (b: boolean | null) => (b === null ? '—' : b ? 'Sí' : 'No')
const pa = (c: PrenatalControl) =>
  c.presion_sistolica === null ? '—' : `${c.presion_sistolica}/${c.presion_diastolica}`

/** Valor resaltado cuando conviene mirarlo (umbral en `controlAlerts`). */
function Valor({ alerta, children }: { alerta: boolean; children: ReactNode }) {
  if (!alerta) return <>{children}</>
  return (
    <span className="inline-flex items-center gap-1 font-medium text-destructive">
      <CircleAlertIcon className="size-3.5 shrink-0" aria-hidden />
      {children}
      <span className="sr-only"> (revisar)</span>
    </span>
  )
}

/** Controles en orden cronológico. En pantallas pequeñas, una fila por control en dos líneas. */
export function ControlsTable({ controls, canEdit, onEdit, linkState }: ControlsTableProps) {
  // Misma serie para todas las filas: el sparkline memoizado no se redibuja si los controles no cambian.
  const serie = useMemo(() => bpSeries(controls), [controls])
  const acciones = (c: PrenatalControl) => (
    <div className="flex justify-end gap-1">
      {c.consultation_id && (
        <TableActionButton label="Ver consulta" icon={EyeIcon} to={`/consultations/${c.consultation_id}`} state={linkState} />
      )}
      {canEdit && <TableActionButton label="Corregir control" icon={PencilIcon} onClick={() => onEdit(c)} />}
    </div>
  )

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead className="text-right">Semana</TableHead>
              <TableHead className="text-right">Peso</TableHead>
              <TableHead className="text-right">PA</TableHead>
              <TableHead className="text-right">AU</TableHead>
              <TableHead className="text-right">FCF</TableHead>
              <TableHead>Mov. fetales</TableHead>
              <TableHead>Edema</TableHead>
              <TableHead className="text-right">Opciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {controls.map((c) => {
              const a = controlAlerts(c)
              return (
                <TableRow key={c.id}>
                  <TableCell>{formatDate(c.fecha)}</TableCell>
                  <TableCell className="text-right">{c.semanas_gestacion}</TableCell>
                  <TableCell className="text-right">{num(c.peso, ' kg')}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Valor alerta={a.presion}>{pa(c)}</Valor>
                      {serie.indexById.has(c.id) && (
                        <BpSparkline data={serie.data} currentIndex={serie.indexById.get(c.id)!} alerta={a.presion} />
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">{num(c.altura_uterina, ' cm')}</TableCell>
                  <TableCell className="text-right">
                    <Valor alerta={a.fcf}>{num(c.fcf)}</Valor>
                  </TableCell>
                  <TableCell>{siNo(c.movimientos_fetales)}</TableCell>
                  <TableCell>
                    <Valor alerta={a.edema}>{siNo(c.edema)}</Valor>
                  </TableCell>
                  <TableCell className="py-1">{acciones(c)}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      <ul className="divide-y divide-border md:hidden">
        {controls.map((c) => {
          const a = controlAlerts(c)
          return (
            <li key={c.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0 space-y-1 text-sm tabular-nums">
                <p className="font-medium">
                  Semana {c.semanas_gestacion}
                  <span className="font-normal text-muted-foreground"> · {formatDate(c.fecha)}</span>
                </p>
                <p className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
                  <span>PA <Valor alerta={a.presion}>{pa(c)}</Valor></span>
                  <span>FCF <Valor alerta={a.fcf}>{num(c.fcf)}</Valor></span>
                  <span>Peso {num(c.peso, ' kg')}</span>
                  <span>AU {num(c.altura_uterina, ' cm')}</span>
                  {c.edema && <Valor alerta>Edema</Valor>}
                </p>
              </div>
              {acciones(c)}
            </li>
          )
        })}
      </ul>

      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
        <CircleAlertIcon className="size-3.5 shrink-0 text-destructive" aria-hidden />
        Resaltado: PA ≥ 140/90, FCF fuera de 110–160 lpm o edema.
      </p>
    </>
  )
}
