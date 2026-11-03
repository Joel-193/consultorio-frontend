import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { PaginationMeta } from '@/types/api'

interface PaginationBarProps {
  meta: PaginationMeta
  onPageChange: (page: number) => void
  /** Deshabilita los botones mientras carga la página siguiente. */
  disabled?: boolean
}

/** "Mostrando 1–15 de 42" + Anterior / Página X de Y / Siguiente. */
export function PaginationBar({ meta, onPageChange, disabled }: PaginationBarProps) {
  const { current_page: page, last_page: last, from, to, total } = meta

  return (
    <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
      <p className="text-sm text-muted-foreground">
        {total === 0 ? 'Sin resultados' : `Mostrando ${from}–${to} de ${total}`}
      </p>
      {last > 1 && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page - 1)}
            disabled={disabled || page <= 1}
          >
            <ChevronLeftIcon />
            Anterior
          </Button>
          <span className="px-1 text-sm tabular-nums">
            Página {page} de {last}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page + 1)}
            disabled={disabled || page >= last}
          >
            Siguiente
            <ChevronRightIcon />
          </Button>
        </div>
      )}
    </div>
  )
}
