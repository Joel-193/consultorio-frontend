import { CircleCheckIcon, CircleIcon, EyeIcon, EyeOffIcon } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PASSWORD_RULES } from '@/lib/password'
import { cn } from '@/lib/utils'

interface PasswordInputProps extends Omit<ComponentProps<typeof Input>, 'type'> {
  /** Muestra debajo los requisitos (según `VITE_PASSWORD_STRICT`), marcados al cumplirse. */
  rules?: { value: string; id: string }
}

/** Campo de contraseña con botón para mostrarla u ocultarla. */
export function PasswordInput({ rules, className, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false)

  return (
    <>
      <div className="relative">
        <Input type={visible ? 'text' : 'password'} className={cn('pr-10', className)} {...props} />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={visible}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </Button>
      </div>
      {rules && (
        <ul id={rules.id} className="space-y-1.5 text-sm" aria-label="Requisitos de la contraseña">
          {PASSWORD_RULES.map((rule) => {
            const ok = rule.test(rules.value)
            return (
              <li
                key={rule.id}
                className={cn('flex items-center gap-2', ok ? 'text-foreground' : 'text-muted-foreground')}
              >
                {ok ? (
                  <CircleCheckIcon className="size-4 shrink-0 text-success" />
                ) : (
                  <CircleIcon className="size-4 shrink-0" />
                )}
                {rule.label}
                <span className="sr-only">{ok ? '(cumplido)' : '(pendiente)'}</span>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
