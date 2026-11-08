import type { FieldPath, FieldValues, UseFormReturn } from 'react-hook-form'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { normalizeTime } from './schedule-utils'

interface TimeFieldProps<T extends FieldValues> {
  form: UseFormReturn<T>
  name: FieldPath<T>
  /** Campo que se vuelve a validar al cambiar este, porque su error depende de ambos. */
  other: FieldPath<T>
  label: string
  readOnly?: boolean
}

/** Hora `HH:mm` como texto: `type="time"` puede mostrar AM/PM según el sistema, y la interfaz es de 24 h. */
export function TimeField<T extends FieldValues>({ form, name, other, label, readOnly }: TimeFieldProps<T>) {
  const error = form.formState.errors[name]
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={name}>{label} *</FieldLabel>
      <Input
        id={name}
        autoComplete="off"
        placeholder="HH:mm"
        readOnly={readOnly}
        aria-invalid={!!error}
        className="tabular-nums"
        {...form.register(name, {
          deps: [other],
          onBlur: (event: React.FocusEvent<HTMLInputElement>) => {
            // Solo si cambia: validar sin motivo borraría un error 422, que el esquema local no conoce.
            const value = normalizeTime(event.target.value)
            if (value === event.target.value) return
            form.setValue(name, value as never, { shouldValidate: form.formState.isSubmitted })
          },
        })}
      />
      <FieldError errors={[error as { message?: string } | undefined]} />
    </Field>
  )
}
