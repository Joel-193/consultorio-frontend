import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from './api'

/**
 * Copia los errores 422 de la API (`errors.campo[0]`) a los campos de react-hook-form.
 * Devuelve true si el error era de validación (ya se muestra bajo cada campo).
 */
export function applyApiErrors<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>): boolean {
  if (!(error instanceof ApiError) || !error.isValidation) return false
  for (const [campo, mensajes] of Object.entries(error.errors)) {
    if (mensajes[0]) setError(campo as Path<T>, { type: 'server', message: mensajes[0] })
  }
  return true
}
