import { clearSession, readSession } from '@/auth/storage'
import type { ApiErrorBody, ValidationErrors } from '@/types/api'

const BASE_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api').replace(/\/$/, '')

export const MENSAJE_SIN_PERMISO = 'No tiene permiso para realizar esta acción.'
export const MENSAJE_SIN_CONEXION =
  'No se pudo conectar con el servidor. Verifique su conexión e intente de nuevo.'

/** Error de la API. `status` 0 = no hubo respuesta (servidor caído, sin red, CORS). */
export class ApiError extends Error {
  readonly status: number
  readonly errors: ValidationErrors
  /** Body completo del error (p. ej. `codigo`, `patient_id`, `citas_pendientes`). */
  readonly body: Record<string, unknown>

  constructor(status: number, message: string, errors: ValidationErrors = {}, body: Record<string, unknown> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
    this.body = body
  }

  get isValidation() {
    return this.status === 422
  }

  /** Primer mensaje de un campo (422), listo para mostrar bajo el input. */
  fieldError(campo: string): string | undefined {
    return this.errors[campo]?.[0]
  }
}

let onUnauthorized: () => void = () => {}

/** El contexto de sesión registra aquí qué hacer ante un 401 (cerrar sesión e ir a /login). */
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

type Query = Record<string, string | number | boolean | null | undefined>

interface RequestOptions {
  query?: Query
  body?: unknown
  signal?: AbortSignal
  /** false en `POST /login`: no envía token ni trata el 401 como sesión vencida. */
  auth?: boolean
  /** `blob`: devuelve el archivo (p. ej. un PDF) en lugar de JSON. */
  responseType?: 'json' | 'blob'
}

function buildUrl(path: string, query?: Query) {
  // Base: el origen actual, para que VITE_API_URL pueda ser relativa (p. ej. /api en producción).
  const url = new URL(BASE_URL + (path.startsWith('/') ? path : `/${path}`), globalThis.location?.origin)
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
  }
  return url
}

async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const { query, body, signal, auth = true, responseType = 'json' } = options
  const headers: Record<string, string> = { Accept: 'application/json' }
  const isForm = body instanceof FormData
  // Con FormData el navegador pone el Content-Type (multipart con su boundary).
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
  if (auth) {
    const token = readSession()?.token
    if (token) headers.Authorization = `Bearer ${token}`
  }

  let response: Response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, MENSAJE_SIN_CONEXION)
  }

  if (response.status === 204) return undefined as T
  if (response.ok && responseType === 'blob') return (await response.blob()) as T

  const data = (await response.json().catch(() => null)) as unknown

  if (response.ok) return data as T

  const errorBody = (data ?? {}) as Partial<ApiErrorBody>

  if (response.status === 401 && auth) {
    clearSession()
    onUnauthorized()
    throw new ApiError(401, 'Su sesión ha expirado. Inicie sesión nuevamente.')
  }

  if (response.status === 403) {
    throw new ApiError(403, errorBody.message || MENSAJE_SIN_PERMISO)
  }

  throw new ApiError(
    response.status,
    errorBody.message || `Error inesperado del servidor (${response.status}).`,
    errorBody.errors,
    errorBody as Record<string, unknown>,
  )
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, 'body'>) => request<T>('GET', path, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('POST', path, { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PUT', path, { ...options, body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PATCH', path, { ...options, body }),
  delete: <T = void>(path: string, options?: RequestOptions) => request<T>('DELETE', path, options),
  /** GET de un archivo con el token (PDF): los enlaces directos no llevan el `Authorization`. */
  blob: (path: string, options?: Omit<RequestOptions, 'body' | 'responseType'>) =>
    request<Blob>('GET', path, { ...options, responseType: 'blob' }),
  /** POST multipart (subir archivos). */
  upload: <T>(path: string, form: FormData, options?: Omit<RequestOptions, 'body'>) =>
    request<T>('POST', path, { ...options, body: form }),
}
