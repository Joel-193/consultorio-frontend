import { useLocation } from 'react-router'

/**
 * Estado que viaja hacia los formularios de citas para volver a la misma vista
 * (calendario con su vista y fecha, o listado con sus filtros y página).
 */
export interface AppointmentNavState {
  from?: string
}

const safe = (value?: string) => (value?.startsWith('/appointments') ? value : undefined)

export function useAppointmentNav() {
  const state = (useLocation().state ?? {}) as AppointmentNavState
  const from = safe(state.from) ?? '/appointments'
  return { from, fromList: from.split('?')[0] === '/appointments/list' }
}
