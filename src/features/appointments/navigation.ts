import { useLocation } from 'react-router'

/**
 * Estado que viaja hacia los formularios de citas para volver a la misma vista
 * (calendario con su vista y fecha, listado con sus filtros y página, o Inicio).
 */
export interface AppointmentNavState {
  from?: string
}

const safe = (value?: string) => (value === '/' || value?.startsWith('/appointments') ? value : undefined)

export function useAppointmentNav() {
  const state = (useLocation().state ?? {}) as AppointmentNavState
  const from = safe(state.from) ?? '/appointments'
  const backLabel = from === '/' ? 'Inicio' : from.split('?')[0] === '/appointments/list' ? 'Listado de citas' : 'Agenda'
  return { from, backLabel }
}
