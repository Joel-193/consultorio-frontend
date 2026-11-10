import type { AppNotification } from '@/types/notification'
import { ROL_LABELS } from '@/types/user'

/** «Ana Ruiz (Secretaria)», o «Sistema» en los avisos automáticos (`creado_por: null`). */
export function autorNotificacion(n: Pick<AppNotification, 'creado_por'>): string {
  return n.creado_por ? `${n.creado_por.nombre} (${ROL_LABELS[n.creado_por.rol]})` : 'Sistema'
}

/**
 * `embarazo_sin_cierre`: ficha de la paciente en la pestaña Embarazos (allí está «Cerrar embarazo»).
 * `null` en los demás tipos o si faltara `patient_id`.
 */
export function enlaceEmbarazo(n: Pick<AppNotification, 'tipo' | 'patient_id'>): string | null {
  return n.tipo === 'embarazo_sin_cierre' && n.patient_id ? `/patients/${n.patient_id}?tab=embarazos` : null
}
