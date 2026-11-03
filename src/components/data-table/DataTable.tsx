import {
  useTable,
  type ColumnVisibilityState,
  type RowData,
  type SortingState,
  type Updater,
} from '@tanstack/react-table'
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  Columns3Icon,
  FilterIcon,
  FilterXIcon,
  RefreshCwIcon,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { ErrorState } from '@/components/ListStates'
import { PaginationBar } from '@/components/PaginationBar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import type { PaginationMeta } from '@/types/api'
import { dataTableFeatures, PAGE_SIZES, type DataTableColumns } from './features'

export interface DataTableProps<TData extends RowData> {
  /** Identificador estable: guarda en el navegador qué columnas se ven. */
  id: string
  columns: DataTableColumns<TData>
  /** Columnas ocultas al principio, p. ej. `{ email: false }` (luego manda la elección del usuario). */
  defaultColumnVisibility?: ColumnVisibilityState
  /** Filas de la página actual, ya ordenadas, filtradas y paginadas por el backend. */
  data: TData[] | undefined
  getRowId: (row: TData) => string
  meta: PaginationMeta | undefined

  sorting: SortingState
  onSortingChange: (sorting: SortingState) => void
  perPage: number
  onPerPageChange: (perPage: number) => void
  onPageChange: (page: number) => void

  isLoading: boolean
  isFetching: boolean
  error: Error | null
  /** Vuelve a consultar la API con la página, filtros y orden actuales. */
  onRefresh: () => void

  /** Búsqueda general, a la izquierda de la barra de herramientas. */
  search?: ReactNode
  /** Controles de filtro por columna (se muestran con el botón "Filtros"). */
  filters?: ReactNode
  activeFilters?: number
  onClearFilters?: () => void

  /** Contenido cuando no hay filas. */
  empty: ReactNode
  /** Botones de la columna "Opciones" (siempre visible, no se puede ocultar). */
  rowActions: (row: TData) => ReactNode
  /** Tarjeta de cada fila en el teléfono (sin las opciones; se agregan debajo). */
  mobileRow: (row: TData) => ReactNode
}

function readVisibility(id: string, defaults: ColumnVisibilityState = {}): ColumnVisibilityState {
  try {
    const saved = localStorage.getItem(`tabla:${id}:columnas`)
    return saved ? { ...defaults, ...(JSON.parse(saved) as ColumnVisibilityState) } : defaults
  } catch {
    return defaults
  }
}

const resolve = <T,>(updater: Updater<T>, current: T): T =>
  typeof updater === 'function' ? (updater as (old: T) => T)(current) : updater

/**
 * Tabla de datos reutilizable con paginación, orden y filtros en el servidor,
 * visibilidad de columnas, botón Refrescar y columna "Opciones".
 */
export function DataTable<TData extends RowData>(props: DataTableProps<TData>) {
  const { id, columns, data, meta, sorting, isLoading, isFetching, error } = props
  const [columnVisibility, setColumnVisibility] = useState(() => readVisibility(id, props.defaultColumnVisibility))
  const [showFilters, setShowFilters] = useState(() => (props.activeFilters ?? 0) > 0)
  const rows: TData[] = data ?? (EMPTY as TData[])

  const table = useTable({
    features: dataTableFeatures,
    columns,
    data: rows,
    getRowId: (row) => props.getRowId(row),
    manualSorting: true,
    enableSortingRemoval: true,
    enableMultiSort: false,
    sortDescFirst: false,
    state: { sorting, columnVisibility },
    onSortingChange: (updater) => props.onSortingChange(resolve(updater, sorting)),
    onColumnVisibilityChange: (updater) =>
      setColumnVisibility((current) => {
        const next = resolve(updater, current)
        try {
          localStorage.setItem(`tabla:${id}:columnas`, JSON.stringify(next))
        } catch {
          // Sin persistencia: se mantiene solo en esta visita.
        }
        return next
      }),
  })

  const hideableColumns = table.getAllLeafColumns().filter((column) => column.getCanHide())
  const refreshing = isFetching && !isLoading

  return (
    <Card className="gap-0 overflow-hidden py-0">
      {/* Barra de herramientas */}
      <div className="space-y-3 border-b border-border p-3 sm:p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {props.search && <div className="min-w-0 flex-1">{props.search}</div>}
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            {props.filters && (
              <Button
                variant={showFilters ? 'secondary' : 'outline'}
                onClick={() => setShowFilters((v) => !v)}
                aria-expanded={showFilters}
              >
                <FilterIcon />
                Filtros
                {(props.activeFilters ?? 0) > 0 && (
                  <Badge className="h-5 min-w-5 px-1.5 tabular-nums">{props.activeFilters}</Badge>
                )}
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <Columns3Icon />
                  Columnas
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel>Mostrar columnas</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {hideableColumns.map((column) => (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    checked={column.getIsVisible()}
                    onCheckedChange={(checked) => column.toggleVisibility(!!checked)}
                    onSelect={(event) => event.preventDefault()}
                  >
                    {columnLabel(column.columnDef.header, column.id)}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" onClick={props.onRefresh} disabled={isFetching} aria-label="Refrescar">
              <RefreshCwIcon className={cn(refreshing && 'animate-spin')} />
              <span className="hidden sm:inline">{refreshing ? 'Actualizando…' : 'Refrescar'}</span>
            </Button>
          </div>
        </div>

        {props.filters && showFilters && (
          <div className="rounded-lg border border-border bg-muted/40 p-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{props.filters}</div>
            {(props.activeFilters ?? 0) > 0 && props.onClearFilters && (
              <Button variant="ghost" size="sm" className="mt-2 -ml-1" onClick={props.onClearFilters}>
                <FilterXIcon />
                Limpiar filtros
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Contenido */}
      {isLoading ? (
        <LoadingRows />
      ) : error && !data ? (
        <ErrorState message={error.message} onRetry={props.onRefresh} />
      ) : rows.length === 0 ? (
        props.empty
      ) : (
        <div className={cn('transition-opacity', refreshing && 'opacity-60')} aria-busy={refreshing}>
          {/* PC y tablet */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((group) => (
                  <TableRow key={group.id} className="hover:bg-transparent">
                    {group.headers.map((header, index) => {
                      const sorted = header.column.getIsSorted()
                      return (
                        <TableHead
                          key={header.id}
                          className={cn(index === 0 && 'pl-4')}
                          aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                        >
                          {header.isPlaceholder ? null : header.column.getCanSort() ? (
                            <button
                              type="button"
                              onClick={header.column.getToggleSortingHandler()}
                              className={cn(
                                '-ml-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 hover:bg-muted hover:text-foreground',
                                sorted && 'text-foreground',
                              )}
                              title={sortTitle(sorted)}
                            >
                              <table.FlexRender header={header} />
                              {sorted === 'asc' ? (
                                <ArrowUpIcon className="size-3.5 text-primary" />
                              ) : sorted === 'desc' ? (
                                <ArrowDownIcon className="size-3.5 text-primary" />
                              ) : (
                                <ArrowUpDownIcon className="size-3.5 opacity-50" />
                              )}
                            </button>
                          ) : (
                            <table.FlexRender header={header} />
                          )}
                        </TableHead>
                      )
                    })}
                    <TableHead className="w-px pr-4 text-right">Opciones</TableHead>
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id}>
                    {row.getVisibleCells().map((cell, index) => (
                      <TableCell key={cell.id} className={cn(index === 0 && 'pl-4')}>
                        <table.FlexRender cell={cell} />
                      </TableCell>
                    ))}
                    <TableCell className="pr-4">
                      <div className="flex items-center justify-end gap-0.5">{props.rowActions(row.original)}</div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Teléfono */}
          <ul className="divide-y divide-border md:hidden">
            {rows.map((row) => (
              <li key={props.getRowId(row)} className="flex items-start gap-2 px-4 py-3">
                <div className="min-w-0 flex-1">{props.mobileRow(row)}</div>
                <div className="flex shrink-0 items-center gap-0.5">{props.rowActions(row)}</div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Pie: filas por página + paginación */}
      {meta && meta.total > 0 && (
        <div className="flex flex-col gap-3 border-t border-border p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground lg:justify-start">
            <span>Filas por página</span>
            <Select value={String(props.perPage)} onValueChange={(value) => props.onPerPageChange(Number(value))}>
              <SelectTrigger size="sm" className="w-18" aria-label="Filas por página">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZES.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="lg:flex-1">
            <PaginationBar meta={meta} onPageChange={props.onPageChange} disabled={isFetching} />
          </div>
        </div>
      )}
    </Card>
  )
}

const EMPTY: never[] = []

function columnLabel(header: unknown, fallback: string) {
  return typeof header === 'string' ? header : fallback
}

function sortTitle(sorted: false | 'asc' | 'desc') {
  if (sorted === 'asc') return 'Orden ascendente. Pulse para ordenar de forma descendente.'
  if (sorted === 'desc') return 'Orden descendente. Pulse para quitar el orden.'
  return 'Pulse para ordenar de forma ascendente.'
}

function LoadingRows() {
  return (
    <div className="space-y-3 p-4" role="status" aria-label="Cargando">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-4">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="hidden h-4 w-24 md:block" />
          <Skeleton className="hidden h-4 w-16 md:block" />
          <Skeleton className="h-6 w-20" />
        </div>
      ))}
    </div>
  )
}
