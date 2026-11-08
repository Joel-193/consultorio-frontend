import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { ESTADO_CITA_LABELS, type EstadoCita } from '@/types/appointment'
import { ESTADO_CITA_CLASS } from './status-colors'

export function AppointmentStatusBadge({ estado, className }: { estado: EstadoCita; className?: string }) {
  return (
    <Badge className={cn('border-transparent', ESTADO_CITA_CLASS[estado], className)}>
      {ESTADO_CITA_LABELS[estado]}
    </Badge>
  )
}

/** Cita programada que el horario de atención o un día no laborable ya no permiten (`GET /appointments/to-reschedule`). */
export function PorReprogramarBadge({ motivo, className }: { motivo?: string; className?: string }) {
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-1.5', className)}>
      <Badge className="border-transparent bg-warning text-warning-foreground">Por reprogramar</Badge>
      {motivo && <span className="text-xs text-muted-foreground">{motivo}</span>}
    </span>
  )
}

/** Marca para el paciente de una cita que fue eliminado (`patient.deleted_at` ≠ null). */
export function DeletedPatientBadge({ className }: { className?: string }) {
  return (
    <Badge variant="outline" className={cn('text-muted-foreground', className)}>
      Eliminado
    </Badge>
  )
}

/** Leyenda de colores de la agenda (las canceladas no aparecen en el calendario). */
export function AppointmentStatusLegend({ className }: { className?: string }) {
  return (
    <ul className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground', className)}>
      {(['programada', 'atendida', 'no_asistio'] as const).map((estado) => (
        <li key={estado} className="flex items-center gap-1.5">
          <span className={cn('size-2.5 rounded-full', ESTADO_CITA_CLASS[estado])} />
          {ESTADO_CITA_LABELS[estado]}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-full bg-warning" />
        Por reprogramar
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-full bg-bloqueo/40" />
        Cierre del consultorio
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-full bg-ausencia/40" />
        Ausencia del doctor
      </li>
    </ul>
  )
}
