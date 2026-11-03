import { useCallback } from 'react'
import { useSearchParams } from 'react-router'
import { DEFAULT_PAGE_SIZE, PAGE_SIZES } from './features'

type Change = Record<string, string | number | null>

/**
 * Estado de una tabla guardado en la URL (`?page=&per_page=&sort=&<filtros>`):
 * sobrevive a "Refrescar", a recargar la página y al botón Atrás.
 * Cambiar el orden, los filtros o las filas por página vuelve a la página 1.
 * `filterKeys` debe ser una constante de módulo (referencia estable).
 */
export function useTableParams<TFilter extends string>(filterKeys: readonly TFilter[]) {
  const [params, setParams] = useSearchParams()

  const page = Math.max(Number(params.get('page')) || 1, 1)
  const perPageParam = Number(params.get('per_page'))
  const perPage = (PAGE_SIZES as readonly number[]).includes(perPageParam) ? perPageParam : DEFAULT_PAGE_SIZE
  const sort = params.get('sort')

  const filters = Object.fromEntries(filterKeys.map((key) => [key, params.get(key) ?? ''])) as Record<TFilter, string>

  const update = useCallback(
    (change: Change, { resetPage = true, replace = false } = {}) =>
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous)
          for (const [key, value] of Object.entries(change)) {
            if (value === null || value === '') next.delete(key)
            else next.set(key, String(value))
          }
          if (resetPage) next.delete('page')
          return next
        },
        { replace },
      ),
    [setParams],
  )

  return {
    page,
    perPage,
    sort,
    filters,
    activeFilters: filterKeys.filter((key) => filters[key]).length,
    setPage: useCallback((next: number) => update({ page: next > 1 ? next : null }, { resetPage: false }), [update]),
    setPerPage: useCallback(
      (next: number) => update({ per_page: next === DEFAULT_PAGE_SIZE ? null : next }),
      [update],
    ),
    setSort: useCallback((next: string | null) => update({ sort: next }), [update]),
    /** Los filtros de texto se escriben con espera, así que reemplazan la entrada del historial. */
    setFilter: useCallback((key: TFilter, value: string) => update({ [key]: value }, { replace: true }), [update]),
    /** Limpia los filtros indicados (por defecto, todos, incluida la búsqueda). */
    clearFilters: useCallback(
      (keys: readonly TFilter[] = filterKeys) => update(Object.fromEntries(keys.map((key) => [key, null]))),
      [update, filterKeys],
    ),
  }
}
