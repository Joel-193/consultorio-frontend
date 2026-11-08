import { Link } from 'react-router'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { formatDate } from '@/lib/dates'
import type { AffectedCita } from './schedule-utils'

interface AffectedAppointmentsDialogProps {
  citas: AffectedCita[] | null
  title: string
  /** Dónde quedaron las citas: dentro del bloqueo o fuera del horario. */
  causa: 'bloqueo' | 'horario'
  onClose: () => void
}

/** Aviso tras un cambio que deja citas afectadas. Solo muestra lo que `toAffected` dejó para el rol. */
export function AffectedAppointmentsDialog({ citas, title, causa, onClose }: AffectedAppointmentsDialogProps) {
  const total = citas?.length ?? 0
  const lugar = causa === 'bloqueo' ? 'dentro de este bloqueo' : 'fuera del horario'
  return (
    <AlertDialog open={citas !== null} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">
              <p>
                {total === 1
                  ? `1 cita programada quedó ${lugar}. No se canceló.`
                  : `${total} citas programadas quedaron ${lugar}. No se cancelaron.`}
              </p>
              <ul className="max-h-48 divide-y divide-border overflow-y-auto rounded-lg border border-border text-foreground">
                {citas?.map((cita) => (
                  <li key={cita.id} className="flex items-center justify-between gap-2 px-3 py-2">
                    <span className="min-w-0">
                      <span className="block tabular-nums">
                        {formatDate(cita.fecha)} · {cita.hora_inicio}–{cita.hora_fin}
                      </span>
                      {cita.paciente && <span className="block truncate text-sm text-muted-foreground">{cita.paciente}</span>}
                    </span>
                    {cita.paciente && (
                      <Link
                        to={`/appointments?fecha=${cita.fecha}`}
                        className="shrink-0 text-sm text-primary underline-offset-3 hover:underline"
                      >
                        Ver en la agenda
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
              <p>{total === 1 ? 'Avise a la secretaria para reprogramarla.' : 'Avise a la secretaria para reprogramarlas.'}</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cerrar</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
