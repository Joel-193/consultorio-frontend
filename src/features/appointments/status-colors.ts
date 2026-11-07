import type { EstadoCita } from '@/types/appointment'

/** Clases de color por estado (tokens `--cita-*` de index.css). */
export const ESTADO_CITA_CLASS: Record<EstadoCita, string> = {
  programada: 'bg-cita-programada text-cita-programada-foreground',
  atendida: 'bg-cita-atendida text-cita-atendida-foreground',
  no_asistio: 'bg-cita-no-asistio text-cita-no-asistio-foreground',
  cancelada: 'bg-cita-cancelada text-cita-cancelada-foreground',
}

/** Variables CSS del color de cada estado, para los eventos del calendario. */
export const ESTADO_CITA_VAR: Record<EstadoCita, { color: string; contrast: string }> = {
  programada: { color: 'var(--cita-programada)', contrast: 'var(--cita-programada-foreground)' },
  atendida: { color: 'var(--cita-atendida)', contrast: 'var(--cita-atendida-foreground)' },
  no_asistio: { color: 'var(--cita-no-asistio)', contrast: 'var(--cita-no-asistio-foreground)' },
  cancelada: { color: 'var(--cita-cancelada)', contrast: 'var(--cita-cancelada-foreground)' },
}

/** Cita programada que el horario o un bloqueo ya no permiten: mismo color que su distintivo. */
export const POR_REPROGRAMAR_VAR = { color: 'var(--warning)', contrast: 'var(--warning-foreground)' }
