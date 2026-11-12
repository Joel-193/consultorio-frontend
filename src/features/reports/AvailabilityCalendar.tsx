import { format, getISODay, parseISO } from 'date-fns'
import { useEffect, useRef } from 'react'
import { es } from 'date-fns/locale'
import { nowInZone } from '@/lib/dates'
import { cn } from '@/lib/utils'
import type { AvailabilityHours } from '@/types/report'

const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
/** Día sin horario de atención: solo el borde, para no confundirlo con un día disponible. */
const SIN_ATENCION = 'border border-dashed border-border bg-transparent'
const horas = (value: number) => `${value.toLocaleString('es-EC', { maximumFractionDigits: 1 })} h`

/** Estado de un día: lo que más horas quitó manda; parcial = menos de todo el horario. */
function estadoDia(dia: AvailabilityHours) {
  const perdidas = dia.horas_cierre + dia.horas_ausencia
  if (dia.horas_turno === 0) return { clase: SIN_ATENCION, texto: 'No se atiende' }
  if (perdidas === 0) return { clase: 'bg-muted', texto: `Disponible (${horas(dia.horas_turno)})` }
  const completo = perdidas >= dia.horas_turno
  const cierre = dia.horas_cierre >= dia.horas_ausencia
  const partes = [
    dia.horas_cierre > 0 && `${horas(dia.horas_cierre)} de cierre`,
    dia.horas_ausencia > 0 && `${horas(dia.horas_ausencia)} de ausencia`,
  ].filter(Boolean)
  return {
    clase: cierre ? (completo ? 'bg-bloqueo' : 'bg-bloqueo/45') : completo ? 'bg-ausencia' : 'bg-ausencia/45',
    texto: `${partes.join(' y ')} de ${horas(dia.horas_turno)} de atención`,
  }
}

const etiquetaDia = (dia: AvailabilityHours) => {
  const texto = format(parseISO(dia.periodo), "EEEE dd/MM/yyyy", { locale: es })
  return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}: ${estadoDia(dia).texto}`
}

/** Leyenda de colores: el color va siempre con su nombre. */
export function CalendarLegend() {
  const items = [
    { clase: 'bg-muted', label: 'Disponible' },
    { clase: 'bg-ausencia/45', label: 'Ausencia por horas' },
    { clase: 'bg-ausencia', label: 'Ausencia todo el día' },
    { clase: 'bg-bloqueo/45', label: 'Cierre por horas' },
    { clase: 'bg-bloqueo', label: 'Cierre todo el día' },
    { clase: SIN_ATENCION, label: 'No se atiende' },
  ]
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map(({ clase, label }) => (
        <li key={label} className="flex items-center gap-1.5">
          <span className={cn('size-3 rounded-xs', clase)} aria-hidden />
          {label}
        </li>
      ))}
    </ul>
  )
}

/**
 * Calendario de calor: un cuadro por día coloreado según las horas de atención perdidas.
 * Un mes se ve como calendario (semanas en filas); un año, como columnas de semanas con scroll horizontal en el móvil.
 * Cada cuadro tiene su detalle en el tooltip nativo y en `aria-label`.
 */
export function AvailabilityCalendar({ dias }: { dias: AvailabilityHours[] }) {
  const scroller = useRef<HTMLDivElement>(null)
  const hoy = nowInZone().date
  // Año en una pantalla angosta: se abre desplazado hasta hoy (o al final si el año ya pasó), donde está lo reciente.
  useEffect(() => {
    const el = scroller.current
    if (!el || el.scrollWidth <= el.clientWidth) return
    const marcado = el.querySelector<HTMLElement>('[data-hoy]')
    el.scrollLeft = marcado ? marcado.offsetLeft - el.clientWidth / 2 : el.scrollWidth
  }, [dias])

  if (dias.length === 0) return null
  const relleno = getISODay(parseISO(dias[0].periodo)) - 1
  const celdas: (AvailabilityHours | null)[] = [...Array.from({ length: relleno }, () => null), ...dias]

  if (dias.length <= 31) {
    return (
      <div className="mx-auto grid max-w-md grid-cols-7 gap-1.5" role="grid" aria-label="Calendario del mes">
        {DIAS.map((d, i) => (
          <div key={i} className="text-center text-xs text-muted-foreground" aria-hidden>
            {d}
          </div>
        ))}
        {celdas.map((dia, i) =>
          dia ? (
            <div
              key={dia.periodo}
              title={etiquetaDia(dia)}
              aria-label={etiquetaDia(dia)}
              className={cn(
                'flex aspect-square items-center justify-center rounded-md text-xs tabular-nums',
                estadoDia(dia).clase,
                dia.horas_cierre + dia.horas_ausencia >= dia.horas_turno && dia.horas_turno > 0 && 'text-primary-foreground',
                dia.periodo === hoy && 'ring-2 ring-foreground',
              )}
            >
              {Number(dia.periodo.slice(8))}
            </div>
          ) : (
            <div key={`vacio-${i}`} aria-hidden />
          ),
        )}
      </div>
    )
  }

  const semanas: (AvailabilityHours | null)[][] = []
  for (let i = 0; i < celdas.length; i += 7) semanas.push(celdas.slice(i, i + 7))
  const meses = semanas.map((semana, i) => {
    const primero = semana.find((d) => d && d.periodo.endsWith('-01')) ?? (i === 0 ? semana.find(Boolean) : undefined)
    return primero ? format(parseISO(primero.periodo), 'MMM', { locale: es }) : ''
  })

  return (
    <div ref={scroller} className="relative overflow-x-auto pb-1">
      <div className="inline-flex gap-1.5" role="grid" aria-label="Calendario del año">
        <div className="grid grid-rows-[1rem_repeat(7,0.875rem)] gap-0.75 pr-1 text-[10px] leading-none text-muted-foreground" aria-hidden>
          <span />
          {DIAS.map((d, i) => (
            <span key={i} className="flex items-center">
              {i % 2 === 0 ? d : ''}
            </span>
          ))}
        </div>
        {semanas.map((semana, i) => (
          <div key={i} className="grid grid-rows-[1rem_repeat(7,0.875rem)] gap-0.75">
            <span className="text-[10px] leading-none whitespace-nowrap text-muted-foreground capitalize" aria-hidden>
              {meses[i]}
            </span>
            {Array.from({ length: 7 }, (_, d) => {
              const dia = semana[d]
              return dia ? (
                <span
                  key={dia.periodo}
                  title={etiquetaDia(dia)}
                  aria-label={etiquetaDia(dia)}
                  data-hoy={dia.periodo === hoy || undefined}
                  className={cn('size-3.5 rounded-xs', estadoDia(dia).clase, dia.periodo === hoy && 'ring-1 ring-foreground')}
                />
              ) : (
                <span key={d} className="size-3.5" aria-hidden />
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
