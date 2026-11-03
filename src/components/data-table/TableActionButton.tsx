import type { LucideIcon } from 'lucide-react'
import type { ComponentProps } from 'react'
import { Link, type To } from 'react-router'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

interface TableActionButtonProps extends Omit<ComponentProps<typeof Button>, 'children' | 'asChild'> {
  /** Texto del tooltip y de lectores de pantalla ("Más información", "Editar", "Eliminar"). */
  label: string
  icon: LucideIcon
  /** Si se indica, el botón es un enlace. */
  to?: To
  state?: unknown
  tone?: 'default' | 'destructive'
}

/** Botón solo con ícono para la columna "Opciones", con tooltip al pasar el mouse. */
export function TableActionButton({
  label,
  icon: Icon,
  to,
  state,
  tone = 'default',
  className,
  ...props
}: TableActionButtonProps) {
  const classes = cn(
    'text-muted-foreground',
    tone === 'destructive' ? 'hover:bg-destructive/10 hover:text-destructive' : 'hover:text-primary',
    className,
  )

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {to ? (
          <Button variant="ghost" size="icon-sm" asChild className={classes} {...props}>
            <Link to={to} state={state} aria-label={label}>
              <Icon />
            </Link>
          </Button>
        ) : (
          <Button variant="ghost" size="icon-sm" aria-label={label} className={classes} {...props}>
            <Icon />
          </Button>
        )}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
