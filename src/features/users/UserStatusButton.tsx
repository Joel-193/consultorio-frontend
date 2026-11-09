import { UserCheckIcon, UserXIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { TableActionButton } from '@/components/data-table/TableActionButton'
import type { User } from '@/types/user'
import { useDeactivateUser, useUpdateUser } from './api'

/** Desactivar (no se borra: tiene consultas y citas a su nombre) o reactivar una cuenta, con confirmación. */
export function UserStatusButton({ user }: { user: User }) {
  const [open, setOpen] = useState(false)
  const deactivate = useDeactivateUser()
  const update = useUpdateUser(user.id)
  const pending = deactivate.isPending || update.isPending

  const confirm = async () => {
    try {
      if (user.activo) {
        await deactivate.mutateAsync(user.id)
        toast.success(`Cuenta de ${user.nombre} desactivada.`)
      } else {
        await update.mutateAsync({ activo: true })
        toast.success(`Cuenta de ${user.nombre} reactivada.`)
      }
    } catch {
      // El toast global ya informa el error.
    } finally {
      setOpen(false)
    }
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      pending={pending}
      onConfirm={confirm}
      tone={user.activo ? 'destructive' : 'default'}
      title={user.activo ? `¿Desactivar a ${user.nombre}?` : `¿Reactivar a ${user.nombre}?`}
      description={
        user.activo ? (
          <p>
            No podrá iniciar sesión y se cerrarán sus sesiones abiertas. Sus registros se conservan y puede reactivarla
            cuando quiera.
          </p>
        ) : (
          <p>Podrá volver a iniciar sesión con su correo y contraseña.</p>
        )
      }
      confirmLabel={user.activo ? 'Desactivar' : 'Reactivar'}
      trigger={
        <TableActionButton
          label={user.activo ? 'Desactivar' : 'Reactivar'}
          icon={user.activo ? UserXIcon : UserCheckIcon}
          tone={user.activo ? 'destructive' : 'default'}
        />
      }
    />
  )
}
