/** Tipos comunes de la API (ver API.md › Convenciones generales). */

/** Recurso único: `{ "data": { ... } }`. */
export interface Resource<T> {
  data: T
}

export interface PaginationLinks {
  first: string | null
  last: string | null
  prev: string | null
  next: string | null
}

export interface PaginationMetaLink {
  url: string | null
  label: string
  active: boolean
}

export interface PaginationMeta {
  current_page: number
  from: number | null
  last_page: number
  per_page: number
  to: number | null
  total: number
  path: string
  links: PaginationMetaLink[]
}

/** Listado paginado (`?page=` y `?per_page=`). */
export interface Paginated<T> {
  data: T[]
  links: PaginationLinks
  meta: PaginationMeta
}

/** Errores de validación 422: `errors.campo[0]` va bajo cada campo. */
export type ValidationErrors = Record<string, string[]>

/** Body de error de la API (401, 403, 404, 422, 429). */
export interface ApiErrorBody {
  message: string
  errors?: ValidationErrors
}
