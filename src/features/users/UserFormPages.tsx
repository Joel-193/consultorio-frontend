import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { useAuth } from '@/auth/useAuth'
import { BackLink } from '@/components/BackLink'
import { ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { useCreateUser, useUpdateUser, useUploadUserPhoto, useUser } from './api'
import { PhotoField, SavedPhotoField } from './PhotoField'
import { UserForm } from './UserForm'

/** Vuelve a la tabla con la misma página, filtros y orden (`state.from`). */
function useUsersList() {
  const from = (useLocation().state as { from?: string } | null)?.from
  return from?.split('?')[0] === '/users' ? from : '/users'
}

/** `/users/new` (admin). La foto se elige aquí y se sube después de crear la cuenta. */
export function UserCreatePage() {
  const navigate = useNavigate()
  const list = useUsersList()
  const create = useCreateUser()
  const upload = useUploadUserPhoto()
  // Foto elegida antes de crear la cuenta, con su URL de vista previa (se libera al cambiarla o al salir).
  const [foto, setFoto] = useState<{ blob: Blob; url: string } | null>(null)
  useEffect(() => {
    if (!foto) return
    return () => URL.revokeObjectURL(foto.url)
  }, [foto])

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        back={<BackLink to={list} label="Usuarios" />}
        title="Nuevo usuario"
        description="Cree la cuenta de un administrador, médico o secretaria."
      />
      <UserForm
        mode="create"
        photo={(nombre) => (
          <PhotoField
            nombre={nombre}
            foto={foto?.url ?? null}
            onSelect={(blob) => setFoto({ blob, url: URL.createObjectURL(blob) })}
            onRemove={() => setFoto(null)}
          />
        )}
        onCancel={() => navigate(list)}
        onSubmit={async (input) => {
          const user = await create.mutateAsync(input)
          if (foto) {
            try {
              await upload.mutateAsync({ id: user.id, foto: foto.blob })
            } catch {
              toast.warning('La cuenta se creó, pero la foto no se pudo subir. Puede subirla desde «Editar».')
            }
          }
          toast.success(`Cuenta de ${user.nombre} creada.`)
          navigate(list, { replace: true })
        }}
      />
    </div>
  )
}

/** `/users/:id/edit` (admin). */
export function UserEditPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const list = useUsersList()
  const { user: me } = useAuth()
  const query = useUser(id)
  const update = useUpdateUser(id)
  // Tras subir la foto, la caché del detalle ya trae la nueva (useUserSaved).
  const user = query.data

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader
        back={<BackLink to={list} label="Usuarios" />}
        title="Editar usuario"
        description={user ? `${user.nombre} · ${user.email}` : undefined}
      />
      {query.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      ) : query.isError || !(Number.isInteger(id) && id > 0) ? (
        <ErrorState
          message={
            !query.error || (query.error instanceof ApiError && query.error.status === 404)
              ? 'El usuario no existe.'
              : query.error.message
          }
          onRetry={() => query.refetch()}
        />
      ) : user ? (
        <UserForm
          key={user.id}
          mode="edit"
          user={user}
          isSelf={user.id === me?.id}
          photo={(nombre) => <SavedPhotoField user={user} nombre={nombre} />}
          onCancel={() => navigate(list)}
          onSubmit={async (input) => {
            const saved = await update.mutateAsync(input)
            toast.success(`Cuenta de ${saved.nombre} actualizada.`)
            navigate(list, { replace: true })
          }}
        />
      ) : null}
    </div>
  )
}
