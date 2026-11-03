import { Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { TableActionButton } from '@/components/data-table/TableActionButton'
import { Button } from '@/components/ui/button'
import type { Patient } from '@/types/patient'
import { useDeletePatient } from './api'

interface DeletePatientButtonProps {
  patient: Patient
  /** `icon`: botón de la columna "Opciones"; `button`: botón con texto (ficha). */
  variant?: 'icon' | 'button'
  onDeleted?: () => void
}

/** Eliminar paciente con confirmación que indica qué registro se borra. */
export function DeletePatientButton({ patient, variant = 'icon', onDeleted }: DeletePatientButtonProps) {
  const [open, setOpen] = useState(false)
  const remove = useDeletePatient()

  const confirm = async () => {
    try {
      await remove.mutateAsync(patient.id)
      setOpen(false)
      toast.success(`Paciente ${patient.nombre_completo} eliminado.`)
      onDeleted?.()
    } catch {
      // El toast global ya informa el error (sin conexión, 403, 5xx); el diálogo se cierra.
      setOpen(false)
    }
  }

  return (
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
  )
}
