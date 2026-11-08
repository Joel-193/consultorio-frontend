import { CheckIcon, ChevronsUpDownIcon, SearchIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useConsultationTypes } from '@/features/consultation-types/api'
import { formatDuration } from '@/lib/dates'
import { cn } from '@/lib/utils'
import type { ConsultationType } from '@/types/consultation-type'

interface ConsultationTypePickerProps {
  id?: string
  value: number | null
  onChange: (type: ConsultationType | null) => void
  /** Tipo que ya tiene la cita, por si se desactivó después: se sigue mostrando. */
  current?: { id: number; nombre: string } | null
  invalid?: boolean
}

/** Selector con búsqueda de los tipos de consulta activos (mismo estilo que el de pacientes). */
export function ConsultationTypePicker({ id, value, onChange, current, invalid }: ConsultationTypePickerProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const query = useConsultationTypes(true)
  const types = query.data ?? []
  const selected = types.find((t) => t.id === value) ?? (current && current.id === value ? current : null)
  const term = search.trim().toLocaleLowerCase('es')
  const visibles = term ? types.filter((t) => t.nombre.toLocaleLowerCase('es').includes(term)) : types

  return (
    <div className="flex gap-1">
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setSearch('')
        }}
      >
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-invalid={invalid}
            className="min-w-0 flex-1 justify-between font-normal"
          >
            <span className={cn('truncate', !selected && 'text-muted-foreground')}>
              {selected ? selected.nombre : query.isLoading ? 'Cargando…' : 'Buscar tipo de consulta…'}
            </span>
            <ChevronsUpDownIcon className="opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-72 p-2">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nombre del tipo"
              aria-label="Buscar tipo de consulta"
              className="h-9 pl-8"
            />
          </div>
          <ul role="listbox" aria-label="Tipos de consulta" className="mt-2 max-h-64 space-y-0.5 overflow-y-auto">
            {visibles.map((type) => (
              <li key={type.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={type.id === value}
                  onClick={() => {
                    onChange(type)
                    setOpen(false)
                    setSearch('')
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:outline-none"
                >
                  <CheckIcon className={cn('size-4 shrink-0', type.id === value ? 'opacity-100' : 'opacity-0')} />
                  <span className="min-w-0 flex-1 truncate font-medium">{type.nombre}</span>
                  {type.duracion_minutos && (
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {formatDuration(type.duracion_minutos)}
                    </span>
                  )}
                </button>
              </li>
            ))}
            {query.isLoading && <li className="px-2 py-4 text-center text-sm text-muted-foreground">Cargando…</li>}
            {!query.isLoading && visibles.length === 0 && (
              <li className="px-2 py-4 text-center text-sm text-muted-foreground">
                {query.isError ? 'No se pudieron cargar los tipos.' : 'Ningún tipo coincide.'}
              </li>
            )}
          </ul>
        </PopoverContent>
      </Popover>
      {value !== null && (
        <Button type="button" variant="ghost" size="icon" aria-label="Quitar tipo de consulta" onClick={() => onChange(null)}>
          <XIcon />
        </Button>
      )}
    </div>
  )
}
