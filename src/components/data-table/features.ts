import {
  columnVisibilityFeature,
  createColumnHelper,
  rowSortingFeature,
  tableFeatures,
  type ColumnDef,
  type RowData,
  type SortingState,
} from '@tanstack/react-table'

/**
 * Funciones de TanStack Table v9 que usa el DataTable.
 * El orden, los filtros y la paginación los hace el backend (`manualSorting`);
 * la tabla solo guarda el estado del orden y qué columnas se ven.
 */
export const dataTableFeatures = tableFeatures({ rowSortingFeature, columnVisibilityFeature })

export type DataTableFeatures = typeof dataTableFeatures

/** Ayudante para definir columnas: `const col = columnHelper<Patient>()`. */
export const columnHelper = <TData extends RowData>() => createColumnHelper<DataTableFeatures, TData>()

// El tipo de valor de cada columna varía; la propia librería usa `any` aquí.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DataTableColumns<TData extends RowData> = Array<ColumnDef<DataTableFeatures, TData, any>>

/** Filas por página disponibles. */
export const PAGE_SIZES = [5, 10, 20, 50] as const
export const DEFAULT_PAGE_SIZE = 10

/** `sort=-cedula` (formato de la API) ↔ `[{ id: 'cedula', desc: true }]` (TanStack). */
export function sortToState(sort: string | null): SortingState {
  if (!sort) return []
  return [{ id: sort.replace(/^-/, ''), desc: sort.startsWith('-') }]
}

export function stateToSort(sorting: SortingState): string | null {
  const first = sorting[0]
  return first ? `${first.desc ? '-' : ''}${first.id}` : null
}
