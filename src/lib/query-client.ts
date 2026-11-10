import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ApiError } from './api'

/**
 * Errores generales → toast. Los que se manejan en otro lugar no se notifican:
 * 401 (redirige a /login), 422 (bajo cada campo) y 429 (cada pantalla con límite lo avisa: login, cambiar contraseña).
 */
function notifyError(error: unknown) {
  if (!(error instanceof ApiError)) return
  if ([401, 422, 429].includes(error.status)) return
  toast.error(error.message, { id: `api-error-${error.status}` })
}

/**
 * Consultas con `meta.notifyOnce` que ya avisaron en la racha de fallos actual. Evita repetir el aviso
 * en cada refresco automático; un refresco correcto termina la racha.
 */
const avisadas = new Set<string>()

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      // `meta.silent`: la pantalla muestra el error junto al dato.
      if (query.meta?.silent) return
      // `meta.handledStatuses`: códigos que la propia pantalla muestra, igual que en las mutaciones.
      const handled = query.meta?.handledStatuses as number[] | undefined
      if (error instanceof ApiError && handled?.includes(error.status)) return
      if (query.meta?.notifyOnce) {
        if (avisadas.has(query.queryHash)) return
        avisadas.add(query.queryHash)
      }
      notifyError(error)
    },
    onSuccess: (_data, query) => {
      avisadas.delete(query.queryHash)
    },
  }),
  mutationCache: new MutationCache({
    // `meta.handledStatuses`: códigos que la propia pantalla muestra (p. ej. 409 al eliminar un paciente).
    onError: (error, _variables, _context, mutation) => {
      const handled = mutation.meta?.handledStatuses as number[] | undefined
      if (error instanceof ApiError && handled?.includes(error.status)) return
      notifyError(error)
    },
  }),
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      // Solo reintentar fallos de conexión o del servidor, nunca errores 4xx.
      retry: (failureCount, error) =>
        error instanceof ApiError && (error.status === 0 || error.status >= 500) && failureCount < 2,
    },
  },
})
