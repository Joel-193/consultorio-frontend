import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { CircleAlertIcon, Loader2Icon, StethoscopeIcon } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { FullScreenLoader } from '@/components/FullScreenLoader'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { canAccess } from '@/layouts/navigation'
import { ApiError } from '@/lib/api'
import { applyApiErrors } from '@/lib/form-errors'
import { ThemeToggle } from '@/theme/ThemeToggle'
import type { User } from '@/types/user'
import { useAuth } from './useAuth'

const schema = z.object({
  email: z.string().trim().min(1, 'Ingrese su correo electrónico.').pipe(z.email('Ingrese un correo electrónico válido.')),
  password: z.string().min(1, 'Ingrese su contraseña.'),
})

type LoginForm = z.infer<typeof schema>

const MENSAJE_429 = 'Demasiados intentos de inicio de sesión. Espere un minuto e intente de nuevo.'

export function LoginPage() {
  const { status, user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from

  const form = useForm<LoginForm>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })
  const { errors } = form.formState

  const mutation = useMutation({
    mutationFn: ({ email, password }: LoginForm) => login(email, password),
    onSuccess: (loggedUser) => navigate(destination(from, loggedUser), { replace: true }),
    onError: (error) => applyApiErrors(error, form.setError),
  })

  if (status === 'loading') return <FullScreenLoader label="Restaurando sesión…" />
  if (status === 'authenticated' && user && !mutation.isPending) {
    return <Navigate to={destination(from, user)} replace />
  }

  const tooManyAttempts = mutation.error instanceof ApiError && mutation.error.status === 429

  return (
    <div className="relative flex min-h-svh items-center justify-center bg-muted p-4">
      <div className="absolute top-3 right-3">
        <ThemeToggle />
      </div>
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <StethoscopeIcon className="size-6" />
          </div>
          <CardTitle className="text-xl">Consultorio Dr. Freddy Pin P.</CardTitle>
          <CardDescription>Ingrese sus credenciales para continuar.</CardDescription>
        </CardHeader>
        <CardContent>
          <form noValidate onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
            <FieldGroup>
              {tooManyAttempts && (
                <Alert variant="destructive">
                  <CircleAlertIcon />
                  <AlertTitle>Acceso bloqueado temporalmente</AlertTitle>
                  <AlertDescription>{MENSAJE_429}</AlertDescription>
                </Alert>
              )}
              <Field data-invalid={!!errors.email}>
                <FieldLabel htmlFor="email">Correo electrónico</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="usuario@consultorio.test"
                  aria-invalid={!!errors.email}
                  autoFocus
                  {...form.register('email')}
                />
                <FieldError errors={[errors.email]} />
              </Field>
              <Field data-invalid={!!errors.password}>
                <FieldLabel htmlFor="password">Contraseña</FieldLabel>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  aria-invalid={!!errors.password}
                  {...form.register('password')}
                />
                <FieldError errors={[errors.password]} />
              </Field>
              <Button type="submit" className="w-full" disabled={mutation.isPending}>
                {mutation.isPending && <Loader2Icon className="animate-spin" />}
                {mutation.isPending ? 'Ingresando…' : 'Ingresar'}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

/** Vuelve a la página que pidió el login solo si el rol del nuevo usuario puede verla. */
function destination(from: string | undefined, user: User) {
  return from && from !== '/login' && canAccess(from.split('?')[0], user.rol) ? from : '/'
}
