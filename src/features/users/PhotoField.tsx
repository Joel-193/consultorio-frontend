import { toast } from 'sonner'
import { ImageUpIcon, Loader2Icon, Trash2Icon } from 'lucide-react'
import { useRef, useState } from 'react'
import { UserAvatar } from '@/components/UserAvatar'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api'
import { prepareAvatar } from '@/lib/image'
import type { User } from '@/types/user'
import { useDeleteUserPhoto, useUploadUserPhoto } from './api'

interface PhotoFieldProps {
  nombre: string
  /** Foto que se muestra (data URI o URL de vista previa); `null` = iniciales. */
  foto: string | null
  /** Recibe la imagen ya validada y reducida a 256×256. */
  onSelect: (foto: Blob) => Promise<void> | void
  onRemove: () => Promise<void> | void
  pending?: boolean
}

/** Foto de perfil: elegir un PNG o JPG (máx. 1 MB) o quitarla para volver a las iniciales. */
export function PhotoField({ nombre, foto, onSelect, onRemove, pending = false }: PhotoFieldProps) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [preparing, setPreparing] = useState(false)
  const busy = pending || preparing

  const choose = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    setPreparing(true)
    try {
      await onSelect(await prepareAvatar(file))
    } catch (cause) {
      // Validación local o 422 de la API aquí; el resto (sin conexión, 403, 5xx) ya lo muestra el toast global.
      if (cause instanceof ApiError) {
        if (cause.isValidation) setError(cause.errors.foto?.[0] ?? cause.message)
      } else if (cause instanceof Error) {
        setError(cause.message)
      }
    } finally {
      setPreparing(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <div className="relative">
        <UserAvatar user={{ nombre: nombre.trim() || '?', foto }} size="lg" />
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-overlay/60 text-primary-foreground">
            <Loader2Icon className="size-6 animate-spin" />
          </span>
        )}
      </div>
      <div className="space-y-2 text-center sm:text-left">
        <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
            <ImageUpIcon />
            {foto ? 'Cambiar foto' : 'Subir foto'}
          </Button>
          {foto && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              onClick={() => {
                setError(null)
                void onRemove()
              }}
            >
              <Trash2Icon />
              Quitar foto
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">PNG o JPG, hasta 1 MB. Sin foto se muestran las iniciales.</p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg"
          className="sr-only"
          tabIndex={-1}
          aria-label="Elegir foto"
          onChange={(event) => void choose(event.target.files?.[0])}
        />
      </div>
    </div>
  )
}

/** Foto de un usuario existente: se guarda en cuanto se elige o se quita. */
export function SavedPhotoField({ user, nombre = user.nombre }: { user: User; nombre?: string }) {
  const upload = useUploadUserPhoto()
  const remove = useDeleteUserPhoto()

  return (
    <PhotoField
      nombre={nombre}
      foto={user.foto}
      pending={upload.isPending || remove.isPending}
      onSelect={async (foto) => {
        await upload.mutateAsync({ id: user.id, foto })
        toast.success('Foto actualizada.')
      }}
      onRemove={async () => {
        try {
          await remove.mutateAsync(user.id)
          toast.success('Foto quitada.')
        } catch {
          // El toast global ya informa el error.
        }
      }}
    />
  )
}
