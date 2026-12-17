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
import { PasswordInput } from '@/components/PasswordInput'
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
    <div className="grid min-h-svh lg:grid-cols-2">
      <aside
        data-sidebar="sidebar"
        className="hidden flex-col justify-between p-10 text-sidebar-foreground lg:flex"
      >
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
            <StethoscopeIcon className="size-6" />
          </div>
          <div className="leading-tight">
            <p className="text-lg font-bold">Consultorio</p>
            <p className="text-sm text-sidebar-muted-foreground">Dr. Freddy Pin P. · Ginecología y Obstetricia</p>
          </div>
        </div>
        <div className="max-w-md space-y-3">
          <h2 className="text-3xl font-semibold leading-tight">Gestión clínica del consultorio</h2>
          <p className="text-sidebar-muted-foreground">
            Pacientes, agenda de citas, historia clínica y horario de atención en un solo lugar.
          </p>
        </div>
        <p className="text-xs text-sidebar-muted-foreground">Acceso exclusivo para el personal del consultorio.</p>
      </aside>
      <div className="relative flex items-center justify-center bg-background p-4">
        <div className="absolute top-3 right-3">
          <ThemeToggle className="size-10 rounded-full" />
        </div>
        <Card className="w-full max-w-sm shadow-md">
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
                    placeholder="usuario@consultorio.com"
                    aria-invalid={!!errors.email}
                    autoFocus
                    {...form.register('email')}
                  />
                  <FieldError errors={[errors.email]} />
                </Field>
                <Field data-invalid={!!errors.password}>
                  <FieldLabel htmlFor="password">Contraseña</FieldLabel>
                  <PasswordInput
                    id="password"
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
    </div>
  )
}

/** Vuelve a la página que pidió el login solo si el rol del nuevo usuario puede verla. */
function destination(from: string | undefined, user: User) {
  return from && from !== '/login' && canAccess(from.split('?')[0], user.rol) ? from : '/'
}
