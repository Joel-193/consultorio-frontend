import { shareOf } from './format'

/**
 * Lista de categorías con su cantidad, su porcentaje y una barra proporcional. La cantidad y el porcentaje van
 * en texto: la barra es un apoyo visual, no la única forma de leer el dato.
 */
export function DistributionList({
  items,
  labels,
}: {
  items: { categoria: string; cantidad: number }[]
  /** Nombre legible por categoría; si falta, se muestra la categoría tal cual. */
  labels?: Record<string, string>
}) {
  const total = items.reduce((sum, item) => sum + item.cantidad, 0)
  return (
    <ul className="space-y-3">
      {items.map(({ categoria, cantidad }) => {
        const parte = shareOf(cantidad, total)
        return (
          <li key={categoria} className="space-y-1">
            <div className="flex justify-between gap-3 text-sm">
              <span className={cantidad === 0 ? 'text-muted-foreground' : undefined}>{labels?.[categoria] ?? categoria}</span>
              <span className="font-medium tabular-nums">
                {cantidad}
                <span className="ml-2 font-normal text-muted-foreground">{Math.round(parte)} %</span>
              </span>
            </div>
            <div className="h-2 rounded-full bg-muted" aria-hidden>
              <div className="h-2 rounded-full bg-chart-1" style={{ width: cantidad === 0 ? 0 : `max(${parte}%, 0.5rem)` }} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
