import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2Icon, SaveIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { PasswordInput } from '@/components/PasswordInput'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { applyApiErrors } from '@/lib/form-errors'
import { PASSWORD_RULES } from '@/lib/password'
import { nombreSchema, telefonoSchema } from '@/lib/user-fields'
import { ROL_LABELS, type Rol, type User } from '@/types/user'
import type { UserInput } from './api'

const ROLES = Object.keys(ROL_LABELS) as [Rol, ...Rol[]]

function buildSchema(mode: 'create' | 'edit') {
  return z
    .object({
      nombre: nombreSchema,
      email: z.string().trim().min(1, 'Ingrese el correo.').pipe(z.email('Ingrese un correo válido.')),
      telefono: telefonoSchema,
      rol: z.enum(ROLES, 'Elija el rol.'),
      activo: z.boolean(),
      password: z.string(),
      password_confirmation: z.string(),
    })
    .superRefine((values, ctx) => {
      // En la edición, vacía = no se cambia.
      if (mode === 'edit' && values.password === '') return
      if (!PASSWORD_RULES.every((rule) => rule.test(values.password))) {
        ctx.addIssue({
          code: 'custom',
          path: ['password'],
          message: values.password ? 'La contraseña no cumple los requisitos.' : 'Ingrese la contraseña.',
        })
      } else if (values.password !== values.password_confirmation) {
        ctx.addIssue({
          code: 'custom',
          path: ['password_confirmation'],
          message: 'Las contraseñas no coinciden.',
        })
      }
    })
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>

interface UserFormProps {
  mode: 'create' | 'edit'
  user?: User
  /** El admin editando su propia cuenta: no puede cambiar su rol ni desactivarse. */
  isSelf?: boolean
  /** Foto, arriba del formulario. Recibe el nombre escrito (para las iniciales). */
  photo: (nombre: string) => ReactNode
  onSubmit: (input: UserInput) => Promise<void>
  onCancel: () => void
}

/** Alta y edición de una cuenta del personal (admin). */
export function UserForm({ mode, user, isSelf = false, photo, onSubmit, onCancel }: UserFormProps) {
  const form = useForm<FormValues>({
    resolver: zodResolver(buildSchema(mode)),
    defaultValues: {
      nombre: user?.nombre ?? '',
      email: user?.email ?? '',
      telefono: user?.telefono ?? '',
      rol: user?.rol,
      activo: user?.activo ?? true,
      password: '',
      password_confirmation: '',
    },
  })
  const { errors, isSubmitting } = form.formState
  const password = useWatch({ control: form.control, name: 'password' })
  const nombre = useWatch({ control: form.control, name: 'nombre' })

  // Edición: los datos válidos esperan aquí hasta que el usuario confirme.
  const [pendingInput, setPendingInput] = useState<UserInput | null>(null)
  const [saving, setSaving] = useState(false)

  const toInput = (values: FormValues): UserInput => ({
    nombre: values.nombre.trim(),
    email: values.email.trim(),
    telefono: values.telefono.trim(),
    // El backend rechaza `rol` y `activo` si el admin se edita a sí mismo.
    ...(isSelf ? {} : { rol: values.rol, activo: values.activo }),
    ...(values.password ? { password: values.password } : {}),
  })

  const save = async (input: UserInput) => {
    try {
      await onSubmit(input)
    } catch (error) {
      if (applyApiErrors(error, form.setError)) {
        const first = Object.keys(form.formState.errors)[0] as keyof FormValues | undefined
        if (first) form.setFocus(first)
      }
    }
  }

  const submit = form.handleSubmit(async (values) => {
    const input = toInput(values)
    if (mode === 'edit') setPendingInput(input)
    else await save(input)
  })

  const confirmSave = async () => {
    if (!pendingInput) return
    setSaving(true)
    await save(pendingInput)
    setSaving(false)
    setPendingInput(null)
  }

  const busy = isSubmitting || saving

  return (
    <form noValidate onSubmit={submit} className="space-y-4 sm:space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Datos de la cuenta</CardTitle>
          <CardDescription>Los campos marcados con * son obligatorios.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {photo(nombre)}
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.nombre}>
              <FieldLabel htmlFor="nombre">Nombre completo *</FieldLabel>
              <Input
                id="nombre"
                aria-invalid={!!errors.nombre}
                autoComplete="off"
                autoFocus={mode === 'create'}
                placeholder="Dr. Freddy Pin P."
                {...form.register('nombre')}
              />
              <FieldError errors={[errors.nombre]} />
            </Field>
            <Field data-invalid={!!errors.email}>
              <FieldLabel htmlFor="email">Correo electrónico *</FieldLabel>
              <Input
                id="email"
                type="email"
                aria-invalid={!!errors.email}
                autoComplete="off"
                {...form.register('email')}
              />
              <FieldDescription>Con este correo inicia sesión.</FieldDescription>
              <FieldError errors={[errors.email]} />
            </Field>
            <Field data-invalid={!!errors.telefono}>
              <FieldLabel htmlFor="telefono">Celular *</FieldLabel>
              <Input
                id="telefono"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="0991234567"
                aria-invalid={!!errors.telefono}
                autoComplete="off"
                {...form.register('telefono')}
              />
              <FieldError errors={[errors.telefono]} />
            </Field>
            {isSelf ? (
              <p className="text-sm text-muted-foreground sm:col-span-2">
                Su propio rol y estado no se pueden cambiar desde su cuenta.
              </p>
            ) : (
              <>
                <Field data-invalid={!!errors.rol}>
                  <FieldLabel htmlFor="rol">Rol *</FieldLabel>
                  <Controller
                    control={form.control}
                    name="rol"
                    render={({ field }) => (
                      <Select value={field.value ?? ''} onValueChange={field.onChange}>
                        <SelectTrigger id="rol" className="w-full" aria-invalid={!!errors.rol}>
                          <SelectValue placeholder="Elija el rol" />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLES.map((rol) => (
                            <SelectItem key={rol} value={rol}>
                              {ROL_LABELS[rol]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FieldError errors={[errors.rol]} />
                </Field>
                <Field orientation="horizontal" className="self-end rounded-lg border border-border p-3">
                  <div className="flex-1 space-y-0.5">
                    <FieldLabel htmlFor="activo">Cuenta activa</FieldLabel>
                    <FieldDescription>Si la desactiva, no podrá iniciar sesión.</FieldDescription>
                  </div>
                  <Controller
                    control={form.control}
                    name="activo"
                    render={({ field }) => (
                      <Switch id="activo" checked={field.value} onCheckedChange={field.onChange} />
                    )}
                  />
                </Field>
              </>
            )}
          </FieldGroup>
        </CardContent>
      </Card>

      {isSelf ? (
        <p className="text-sm text-muted-foreground">
          Para cambiar su propia contraseña use{' '}
          <Link to="/profile" className="font-medium text-primary underline-offset-4 hover:underline">
            «Mi perfil»
          </Link>
          , donde se pide la contraseña actual.
        </p>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{mode === 'create' ? 'Contraseña' : 'Cambiar contraseña'}</CardTitle>
            <CardDescription>
              {mode === 'create'
                ? 'Entréguela a la persona; podrá cambiarla desde «Mi perfil».'
                : 'Déjela vacía para no cambiarla. Si la cambia, se cerrarán las sesiones abiertas de esta persona.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={!!errors.password}>
                <FieldLabel htmlFor="password">{mode === 'create' ? 'Contraseña *' : 'Nueva contraseña'}</FieldLabel>
                <PasswordInput
                  id="password"
                  autoComplete="new-password"
                  aria-invalid={!!errors.password}
                  aria-describedby="password-reglas"
                  rules={mode === 'create' || password ? { value: password, id: 'password-reglas' } : undefined}
                  {...form.register('password')}
                />
                <FieldError errors={[errors.password]} />
              </Field>
              <Field data-invalid={!!errors.password_confirmation}>
                <FieldLabel htmlFor="password_confirmation">
                  {mode === 'create' ? 'Confirmar contraseña *' : 'Confirmar nueva contraseña'}
                </FieldLabel>
                <PasswordInput
                  id="password_confirmation"
                  autoComplete="new-password"
                  aria-invalid={!!errors.password_confirmation}
                  {...form.register('password_confirmation')}
                />
                <FieldError errors={[errors.password_confirmation]} />
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? <Loader2Icon className="animate-spin" /> : <SaveIcon />}
          {mode === 'create' ? 'Crear usuario' : 'Guardar cambios'}
        </Button>
      </div>

      {mode === 'edit' && (
        <ConfirmDialog
          open={pendingInput !== null}
          onOpenChange={(open) => !open && setPendingInput(null)}
          pending={saving}
          onConfirm={() => void confirmSave()}
          confirmLabel="Guardar"
          title="¿Guardar los cambios?"
          description={
            <>
              Se actualizará la cuenta de <strong className="text-foreground">{pendingInput?.nombre}</strong>
              {pendingInput?.password ? ' y se cambiará su contraseña' : ''}
              {pendingInput?.activo === false && user?.activo ? '. La cuenta quedará desactivada' : ''}. Si cancela,
              podrá seguir editando el formulario.
            </>
          }
        />
      )}
    </form>
  )
}
