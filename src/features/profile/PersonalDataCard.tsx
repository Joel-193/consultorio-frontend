import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2Icon, MailIcon, SaveIcon, ShieldCheckIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { SavedPhotoField } from '@/features/users/PhotoField'
import { applyApiErrors } from '@/lib/form-errors'
import { nombreSchema, telefonoSchema } from '@/lib/user-fields'
import { ROL_LABELS, type User } from '@/types/user'
import { useUpdateProfile, type ProfileInput } from './api'

const schema = z.object({ nombre: nombreSchema, telefono: telefonoSchema })
type FormValues = z.infer<typeof schema>

const toValues = (user: User): FormValues => ({ nombre: user.nombre, telefono: user.telefono ?? '' })

/**
 * Datos personales del usuario de la sesión: foto, nombre y celular (editables) y correo y rol (solo lectura,
 * los cambia el admin). Si un campo queda vacío o inválido no se envía nada.
 */
export function PersonalDataCard({ user }: { user: User }) {
  const update = useUpdateProfile()
  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: toValues(user) })
  const { errors, isDirty } = form.formState
  const nombre = useWatch({ control: form.control, name: 'nombre' })

  // Los datos válidos esperan aquí hasta que el usuario confirme; si cancela, conserva lo escrito.
  const [pending, setPending] = useState<ProfileInput | null>(null)

  const submit = form.handleSubmit((values) =>
    setPending({ nombre: values.nombre.trim(), telefono: values.telefono.trim() }),
  )

  const confirm = async () => {
    if (!pending) return
    try {
      const saved = await update.mutateAsync(pending)
      form.reset(toValues(saved))
      toast.success('Datos actualizados.')
    } catch (error) {
      applyApiErrors(error, form.setError)
    } finally {
      setPending(null)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Datos personales</CardTitle>
        <CardDescription>Para cambiar su correo o su rol, pídalo al administrador.</CardDescription>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={submit} className="space-y-6">
          <SavedPhotoField user={user} nombre={nombre.trim() || user.nombre} />
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.nombre}>
              <FieldLabel htmlFor="perfil-nombre">Nombre completo *</FieldLabel>
              <Input
                id="perfil-nombre"
                autoComplete="name"
                aria-invalid={!!errors.nombre}
                {...form.register('nombre')}
              />
              <FieldError errors={[errors.nombre]} />
            </Field>
            <Field data-invalid={!!errors.telefono}>
              <FieldLabel htmlFor="perfil-telefono">Celular *</FieldLabel>
              <Input
                id="perfil-telefono"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="0991234567"
                autoComplete="tel"
                aria-invalid={!!errors.telefono}
                {...form.register('telefono')}
              />
              <FieldError errors={[errors.telefono]} />
            </Field>
          </FieldGroup>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Item label="Correo" icon={<MailIcon />}>
              {user.email}
            </Item>
            <Item label="Rol" icon={<ShieldCheckIcon />}>
              {ROL_LABELS[user.rol]}
            </Item>
          </dl>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {isDirty && (
              <Button type="button" variant="outline" onClick={() => form.reset(toValues(user))}>
                Descartar cambios
              </Button>
            )}
            <Button type="submit" disabled={!isDirty || update.isPending}>
              {update.isPending ? <Loader2Icon className="animate-spin" /> : <SaveIcon />}
              Guardar datos
            </Button>
          </div>
        </form>
      </CardContent>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        pending={update.isPending}
        onConfirm={() => void confirm()}
        confirmLabel="Guardar"
        title="¿Guardar sus datos?"
        description={
          <>
            Su nombre quedará como <strong className="text-foreground">{pending?.nombre}</strong> y su celular como{' '}
            <strong className="text-foreground">{pending?.telefono}</strong>. Si cancela, podrá seguir editando.
          </>
        }
      />
    </Card>
  )
}

function Item({ label, icon, children }: { label: string; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="flex items-center gap-1.5 text-sm [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground">
        {icon}
        <span className="min-w-0 break-words">{children}</span>
      </dd>
    </div>
  )
}
