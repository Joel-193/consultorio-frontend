import { useLocation } from 'react-router'

/**
 * Estado que viaja hacia las pantallas clínicas (historia y consultas) para volver a donde se
 * partió: la ficha del paciente, la agenda o el listado de citas.
 */
export interface ClinicalNavState {
  from?: string
  /** URL de la tabla de pacientes, para que la ficha conserve su "Volver". */
  list?: string
}

const ORIGENES = ['/patients', '/appointments', '/consultations']
const safe = (value?: string) => (value && ORIGENES.some((o) => value.startsWith(o)) ? value : undefined)

/** Texto del enlace "Volver" según la pantalla de origen. */
export function backLabel(to: string) {
  const path = to.split('?')[0]
  if (path === '/appointments/list') return 'Listado de citas'
  if (path.startsWith('/appointments')) return 'Agenda'
  if (path.startsWith('/consultations')) return 'Consulta'
  if (path === '/patients') return 'Pacientes'
  return 'Ficha del paciente'
}

export function useClinicalNav(fallback: string) {
  const state = (useLocation().state ?? {}) as ClinicalNavState
  const from = safe(state.from) ?? fallback
  return { from, list: state.list?.startsWith('/patients') ? state.list : undefined }
}
