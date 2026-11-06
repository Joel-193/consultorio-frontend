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

/** Aviso tras guardar un bloqueo con citas dentro. Solo muestra lo que `toAffected` dejó para el rol. */
export function AffectedAppointmentsDialog({ citas, onClose }: { citas: AffectedCita[] | null; onClose: () => void }) {
  const total = citas?.length ?? 0
  return (
    <AlertDialog open={citas !== null} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Día no laborable guardado</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">
              <p>
                {total === 1
                  ? '1 cita programada quedó dentro de este bloqueo. No se canceló.'
                  : `${total} citas programadas quedaron dentro de este bloqueo. No se cancelaron.`}
              </p>
              <ul className="max-h-48 divide-y divide-border overflow-y-auto rounded-lg border border-border text-foreground">
                {citas?.map((cita) => (
                  <li key={cita.id} className="flex items-center justify-between gap-2 px-3 py-2">
                    <span className="min-w-0">
                      <span className="block tabular-nums">
                        {formatDate(cita.fecha)} · {cita.hora}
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
