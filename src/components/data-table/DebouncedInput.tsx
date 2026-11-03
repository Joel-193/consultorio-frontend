import { XIcon } from 'lucide-react'
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

interface DebouncedInputProps extends Omit<ComponentProps<typeof Input>, 'value' | 'onChange'> {
  value: string
  /** Se llama con el texto sin espacios extremos, `delay` ms después de dejar de escribir. */
  onChange: (value: string) => void
  delay?: number
  /** Ícono a la izquierda (p. ej. lupa). */
  icon?: ReactNode
}

/** Campo de texto para búsquedas y filtros: espera a que se deje de escribir y permite limpiar. */
export function DebouncedInput({ value, onChange, delay = 400, icon, className, ...props }: DebouncedInputProps) {
  const [text, setText] = useState(value)
  const [external, setExternal] = useState(value)

  // Si el valor cambia desde fuera (p. ej. "Limpiar filtros"), se refleja en el campo.
  if (value !== external) {
    setExternal(value)
    setText(value)
  }

  useEffect(() => {
    if (text.trim() === value) return
    const timer = window.setTimeout(() => onChange(text.trim()), delay)
    return () => window.clearTimeout(timer)
  }, [text, value, delay, onChange])

  return (
    <div className="relative">
      {icon && (
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground [&_svg]:size-4">
          {icon}
        </span>
      )}
      <Input
        {...props}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className={cn('pr-9', icon && 'pl-9', className)}
      />
      {text && (
        <button
          type="button"
          onClick={() => {
            setText('')
            onChange('')
          }}
          aria-label="Limpiar"
          className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <XIcon className="size-4" />
        </button>
      )}
    </div>
  )
}
