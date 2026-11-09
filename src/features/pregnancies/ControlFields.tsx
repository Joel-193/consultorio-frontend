import { Controller, type FieldErrors, type FieldValues, type Path, type UseFormReturn } from 'react-hook-form'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import type { ControlValues } from './control-schema'

interface ControlFieldsProps<T extends FieldValues> {
  form: UseFormReturn<T>
  /** `''` si el formulario es solo el control; `'control_prenatal.'` dentro de la consulta. */
  prefix: '' | 'control_prenatal.'
  disabled?: boolean
}

type Campo = keyof ControlValues

/** Mediciones del control prenatal. Comparten esquema y nombres con la API, así los 422 caen en su campo. */
export function ControlFields<T extends FieldValues>({ form, prefix, disabled }: ControlFieldsProps<T>) {
  const name = (campo: Campo) => `${prefix}${campo}` as Path<T>
  const id = (campo: Campo) => `${prefix.replace('.', '-')}${campo}`
  const all = form.formState.errors as FieldErrors
  const errors = (prefix ? (all.control_prenatal ?? {}) : all) as FieldErrors<ControlValues>

  const numero = (campo: Campo, label: string, unidad: string, step: string) => (
    <Field data-invalid={!!errors[campo]}>
      <FieldLabel htmlFor={id(campo)}>
        {label} <span className="font-normal text-muted-foreground">({unidad})</span>
      </FieldLabel>
      <Input
        id={id(campo)}
        type="number"
        inputMode="decimal"
        step={step}
        disabled={disabled}
        className="tabular-nums"
        aria-invalid={!!errors[campo]}
        {...form.register(name(campo))}
      />
      <FieldError errors={[errors[campo]]} />
    </Field>
  )

  const siNo = (campo: 'movimientos_fetales' | 'edema', label: string) => (
    <Field data-invalid={!!errors[campo]}>
      <FieldLabel htmlFor={id(campo)}>{label}</FieldLabel>
      <Controller
        control={form.control}
        name={name(campo)}
        render={({ field }) => (
          <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
            <SelectTrigger id={id(campo)} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="sin_dato">Sin dato</SelectItem>
              <SelectItem value="si">Sí</SelectItem>
              <SelectItem value="no">No</SelectItem>
            </SelectContent>
          </Select>
        )}
      />
      <FieldError errors={[errors[campo]]} />
    </Field>
  )

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {numero('peso', 'Peso', 'kg', '0.1')}
      {numero('fcf', 'FCF', 'lpm', '1')}
      {numero('presion_sistolica', 'PA sistólica', 'mmHg', '1')}
      {numero('presion_diastolica', 'PA diastólica', 'mmHg', '1')}
      {numero('altura_uterina', 'Altura uterina', 'cm', '0.5')}
      <div className="hidden sm:block" aria-hidden />
      {siNo('movimientos_fetales', 'Movimientos fetales')}
      {siNo('edema', 'Edema')}
      <Field data-invalid={!!errors.observaciones} className="sm:col-span-2">
        <FieldLabel htmlFor={id('observaciones')}>Observaciones del control</FieldLabel>
        <Textarea
          id={id('observaciones')}
          rows={2}
          maxLength={5000}
          disabled={disabled}
          aria-invalid={!!errors.observaciones}
          {...form.register(name('observaciones'))}
        />
        <FieldError errors={[errors.observaciones]} />
      </Field>
    </div>
  )
}
