import { toast } from 'sonner'
import { api, ApiError } from '@/lib/api'

type Query = Record<string, string | number | null | undefined>

/**
 * Abre un PDF de la API en una pestaña nueva. Se pide con el token (`fetch` → `blob`), porque un enlace directo
 * no lleva el `Authorization`. La pestaña se abre antes de la petición para que el navegador no la bloquee.
 */
export async function openPdf(path: string, query?: Query, errorMessage = 'No se pudo abrir el PDF.') {
  const tab = window.open('', '_blank')
  try {
    const pdf = await api.blob(path, { query })
    const url = URL.createObjectURL(pdf)
    if (tab) tab.location.href = url
    else window.location.assign(url)
    // La pestaña ya cargó el PDF; se libera la memoria después.
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (error) {
    tab?.close()
    if (!(error instanceof ApiError && error.status === 401)) {
      toast.error(error instanceof ApiError ? error.message : errorMessage)
    }
  }
}
