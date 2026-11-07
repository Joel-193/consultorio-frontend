import { toast } from 'sonner'
import { ApiError } from './api'

export const isNotFound = (error: unknown) => error instanceof ApiError && error.status === 404

/**
 * Un panel abierto apunta a un registro que ya no existe, p. ej. porque se eliminó en otro equipo.
 * El mensaje es propio porque el 404 de la API viene en inglés. Quien llama refresca la lista y cierra el panel.
 */
export const avisarNoExiste = () => toast.error('Este registro ya no existe.', { id: 'registro-no-existe' })
