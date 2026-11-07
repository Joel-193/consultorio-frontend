import { useLocation } from 'react-router'

/**
 * Estado que viaja hacia los formularios de citas para volver a la misma vista
 * (calendario con su vista y fecha, listado con sus filtros y página, Inicio o Días no laborables).
 */
export interface AppointmentNavState {
  from?: string
}

/** Agenda en vista de día. Al navegar con `state: { irA: Date.now() }` se reinicia aunque ya esté abierta. */
export const agendaDelDia = (fecha: string) => `/appointments?vista=timeGridDay&fecha=${fecha}`

const DIAS_NO_LABORABLES = '/schedule/blocks'

const safe = (value?: string) =>
  value === '/' || value === DIAS_NO_LABORABLES || value?.startsWith('/appointments') ? value : undefined

export function useAppointmentNav() {
  const state = (useLocation().state ?? {}) as AppointmentNavState
  const from = safe(state.from) ?? '/appointments'
  const backLabel =
    from === '/'
      ? 'Inicio'
      : from === DIAS_NO_LABORABLES
        ? 'Días no laborables'
        : from.split('?')[0] === '/appointments/list'
          ? 'Listado de citas'
          : 'Agenda'
  return { from, backLabel }
}
