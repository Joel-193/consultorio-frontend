import { Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { TableActionButton } from '@/components/data-table/TableActionButton'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api'
import { formatDate } from '@/lib/dates'
import type { Appointment } from '@/types/appointment'
import type { Patient } from '@/types/patient'
import { useDeletePatient } from './api'

interface DeletePatientButtonProps {
  patient: Patient
  /** `icon`: botón de la columna "Opciones"; `button`: botón con texto (ficha). */
  variant?: 'icon' | 'button'
  onDeleted?: () => void
}

/** 409 de `DELETE /patients/{id}`: el paciente tiene citas programadas pendientes. */
interface Blocked {
  message: string
  citas: Pick<Appointment, 'id' | 'fecha' | 'hora_inicio' | 'hora_fin'>[]
}

/** Eliminar paciente con confirmación que indica qué registro se borra. */
export function DeletePatientButton({ patient, variant = 'icon', onDeleted }: DeletePatientButtonProps) {
  const [open, setOpen] = useState(false)
  const [blocked, setBlocked] = useState<Blocked | null>(null)
  const remove = useDeletePatient()

  const confirm = async () => {
    try {
      await remove.mutateAsync(patient.id)
      setOpen(false)
      toast.success(`Paciente ${patient.nombre_completo} eliminado.`)
      onDeleted?.()
    } catch (error) {
      // El toast global ya informa los demás errores (sin conexión, 403, 5xx); el diálogo se cierra.
      setOpen(false)
      if (error instanceof ApiError && error.status === 409) {
        const citas = error.body.citas_pendientes
        setBlocked({ message: error.message, citas: Array.isArray(citas) ? (citas as Blocked['citas']) : [] })
      }
    }
  }

  return (
    <>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        tone="destructive"
        pending={remove.isPending}
        onConfirm={() => void confirm()}
        confirmLabel="Eliminar"
        title="¿Eliminar este paciente?"
        description={
          <>
            <span className="block rounded-lg border border-border bg-muted/50 px-3 py-2 text-foreground">
              <span className="block font-medium">{patient.nombre_completo}</span>
              <span className="block text-sm text-muted-foreground">
                {patient.numero_historia} · CI {patient.cedula}
              </span>
            </span>
            <span className="block">
              Dejará de aparecer en los listados y búsquedas. Sus registros clínicos se conservan.
            </span>
          </>
        }
        trigger={
          variant === 'icon' ? (
            <TableActionButton label="Eliminar" icon={Trash2Icon} tone="destructive" />
          ) : (
            <Button variant="destructive">
              <Trash2Icon />
              Eliminar
            </Button>
          )
        }
      />

      <AlertDialog open={blocked !== null} onOpenChange={(next) => !next && setBlocked(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>No se puede eliminar a {patient.nombre_completo}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>{blocked?.message}</p>
                {!!blocked?.citas.length && (
                  <ul className="divide-y divide-border rounded-lg border border-border text-foreground">
                    {blocked.citas.map((cita) => (
                      <li key={cita.id} className="flex items-center justify-between gap-2 px-3 py-2">
                        <span className="tabular-nums">
                          {formatDate(cita.fecha)} · {cita.hora_inicio}–{cita.hora_fin}
                        </span>
                        <Link
                          to={`/appointments?fecha=${cita.fecha}`}
                          className="text-sm text-primary underline-offset-3 hover:underline"
                        >
                          Ver en la agenda
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cerrar</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
