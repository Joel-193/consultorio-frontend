import { zodResolver } from '@hookform/resolvers/zod'
import { KeyRoundIcon, Loader2Icon } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { useAuth } from '@/auth/useAuth'
import { PageHeader } from '@/components/PageHeader'
import { PasswordInput } from '@/components/PasswordInput'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { ApiError } from '@/lib/api'
import { applyApiErrors } from '@/lib/form-errors'
import { PASSWORD_RULES } from '@/lib/password'
import { MENSAJE_PASSWORD_429, useChangePassword } from './api'
import { PersonalDataCard } from './PersonalDataCard'

const schema = z
  .object({
    current_password: z.string().min(1, 'Ingrese su contraseña actual.'),
    password: z.string(),
    password_confirmation: z.string(),
  })
  .superRefine((values, ctx) => {
    if (!PASSWORD_RULES.every((rule) => rule.test(values.password))) {
      ctx.addIssue({
        code: 'custom',
        path: ['password'],
        message: values.password ? 'La contraseña no cumple los requisitos.' : 'Ingrese la nueva contraseña.',
      })
    } else if (values.password === values.current_password) {
      ctx.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'La nueva contraseña debe ser distinta de la actual.',
      })
    } else if (values.password !== values.password_confirmation) {
      ctx.addIssue({
        code: 'custom',
        path: ['password_confirmation'],
        message: 'Las contraseñas no coinciden.',
      })
    }
  })

type FormValues = z.infer<typeof schema>

const EMPTY: FormValues = {
  current_password: '',
  password: '',
  password_confirmation: '',
}

/** `/profile` — todos los roles: datos personales, foto y contraseña propias. */
export function ProfilePage() {
  const { user } = useAuth()
  if (!user) return null

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader title="Mi perfil" description="Actualice sus datos personales, su foto y su contraseña." />
      <div className="space-y-4 sm:space-y-6">
        <PersonalDataCard key={user.id} user={user} />
        <ChangePasswordCard />
      </div>
    </div>
  )
}

function ChangePasswordCard() {
  const change = useChangePassword()
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY,
  })
  const { errors, isSubmitting } = form.formState
  const password = useWatch({ control: form.control, name: 'password' })

  const submit = form.handleSubmit(async (values) => {
    try {
      await change.mutateAsync(values)
      form.reset(EMPTY)
      toast.success('Contraseña actualizada. Se cerraron sus otras sesiones abiertas.')
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        toast.error(MENSAJE_PASSWORD_429, { id: 'password-429' })
        return
      }
      if (applyApiErrors(error, form.setError)) {
        const first = Object.keys(form.formState.errors)[0] as keyof FormValues | undefined
        if (first) form.setFocus(first)
      }
    }
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRoundIcon className="size-4.5 text-muted-foreground" />
          Cambiar contraseña
        </CardTitle>
        <CardDescription>Por seguridad, primero escriba su contraseña actual.</CardDescription>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={submit} className="space-y-6">
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.current_password} className="sm:col-span-2 sm:max-w-[calc(50%-0.5rem)]">
              <FieldLabel htmlFor="current_password">Contraseña actual</FieldLabel>
              <PasswordInput
                id="current_password"
                autoComplete="current-password"
                aria-invalid={!!errors.current_password}
                {...form.register('current_password')}
              />
              <FieldError errors={[errors.current_password]} />
            </Field>
            <Field data-invalid={!!errors.password}>
              <FieldLabel htmlFor="new_password">Nueva contraseña</FieldLabel>
              <PasswordInput
                id="new_password"
                autoComplete="new-password"
                aria-invalid={!!errors.password}
                aria-describedby="perfil-reglas"
                rules={{ value: password, id: 'perfil-reglas' }}
                {...form.register('password')}
              />
              <FieldError errors={[errors.password]} />
            </Field>
            <Field data-invalid={!!errors.password_confirmation}>
              <FieldLabel htmlFor="password_confirmation">Confirmar nueva contraseña</FieldLabel>
              <PasswordInput
                id="password_confirmation"
                autoComplete="new-password"
                aria-invalid={!!errors.password_confirmation}
                {...form.register('password_confirmation')}
              />
              <FieldError errors={[errors.password_confirmation]} />
            </Field>
          </FieldGroup>
          <div className="flex justify-end">
            <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
              {isSubmitting ? <Loader2Icon className="animate-spin" /> : <KeyRoundIcon />}
              Cambiar contraseña
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
