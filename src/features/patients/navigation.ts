import { useLocation } from 'react-router'

/**
 * Estado que viaja entre la tabla, la ficha y la edición de pacientes para
 * volver a la misma vista (página, filtros y orden de la tabla).
 */
export interface PatientNavState {
  /** Pantalla a la que se vuelve al cancelar o guardar. */
  from?: string
  /** URL de la tabla, con su página, filtros y orden, o `/` si se llegó desde Inicio. */
  list?: string
}

const safe = (value?: string) => (value?.startsWith('/patients') ? value : undefined)

export function usePatientNav() {
  const state = (useLocation().state ?? {}) as PatientNavState
  const list = state.list === '/' ? '/' : (safe(state.list) ?? '/patients')
  return { from: safe(state.from), list, listLabel: list === '/' ? 'Inicio' : 'Pacientes' }
}
