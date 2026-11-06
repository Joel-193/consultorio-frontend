import { CalendarXIcon, CircleCheckIcon, UserXIcon, type LucideIcon } from 'lucide-react'
import type { StatusInput } from '@/types/appointment'

export type NuevoEstado = StatusInput['estado']

export const ACCIONES: Record<NuevoEstado, { label: string; title: string; icon: LucideIcon; done: string }> = {
  atendida: { label: 'Atendida', title: '¿Marcar la cita como atendida?', icon: CircleCheckIcon, done: 'Cita marcada como atendida.' },
  no_asistio: { label: 'No asistió', title: '¿Marcar que el paciente no asistió?', icon: UserXIcon, done: 'Cita marcada como «no asistió».' },
  cancelada: { label: 'Cancelar cita', title: '¿Cancelar la cita?', icon: CalendarXIcon, done: 'Cita cancelada.' },
}
