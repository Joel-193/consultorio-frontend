import { Controller, useWatch, type FieldErrors, type FieldValues, type Path, type PathValue, type UseFormReturn } from 'react-hook-form'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { formatDate, todayApi } from '@/lib/dates'
import { MOTIVO_CIERRE_GRUPOS, MOTIVO_CIERRE_LABELS, type MotivoCierre } from '@/types/pregnancy'
import { fechaSugerida, sinDesenlace, type ClosureValues } from './closure'

interface ClosureFieldsProps<T extends FieldValues> {
  /** Formulario con `motivo_cierre`, `fecha_cierre` y `observaciones_cierre` en la raíz (nombres de la API). */
  form: UseFormReturn<T>
  /** true al cerrar un embarazo en curso (motivo y fecha obligatorios). */
  requerido: boolean
  /** Fecha del último control, para sugerirla en abandono o traslado. */
  ultimoControl?: string | null
  /** Al elegir el motivo, proponer la fecha (si no se tocó). Solo al cerrar; en un antecedente no hay «hoy» útil. */
  sugerirFecha?: boolean
  disabled?: boolean
}

/** Motivo, fecha y observaciones del cierre de un embarazo. Nombres de la API: los 422 caen en su campo. */
export function ClosureFields<T extends FieldValues>({
  form,
  requerido,
  ultimoControl,
  sugerirFecha = false,
  disabled,
}: ClosureFieldsProps<T>) {
  const name = (campo: keyof ClosureValues) => campo as Path<T>
  const errors = form.formState.errors as FieldErrors<ClosureValues>
  const motivo = useWatch({ control: form.control, name: name('motivo_cierre') }) as ClosureValues['motivo_cierre']
  const ast = requerido ? ' *' : ''

  const elegir = (next: MotivoCierre) => {
    if (sugerirFecha && !form.getFieldState(name('fecha_cierre')).isDirty) {
      form.setValue(name('fecha_cierre'), fechaSugerida(next, ultimoControl, todayApi()) as PathValue<T, Path<T>>)
    }
  }

  return (
    <>
      <Field data-invalid={!!errors.motivo_cierre}>
        <FieldLabel htmlFor="motivo_cierre">Motivo de cierre{ast}</FieldLabel>
        <Controller
          control={form.control}
          name={name('motivo_cierre')}
          render={({ field }) => (
            <Select
              value={field.value || undefined}
              onValueChange={(v) => {
                field.onChange(v)
                elegir(v as MotivoCierre)
              }}
              disabled={disabled}
            >
              <SelectTrigger id="motivo_cierre" className="w-full" aria-invalid={!!errors.motivo_cierre}>
                <SelectValue placeholder="Seleccione el motivo" />
              </SelectTrigger>
              <SelectContent>
                {MOTIVO_CIERRE_GRUPOS.map((grupo) => (
                  <SelectGroup key={grupo.label}>
                    <SelectLabel>{grupo.label}</SelectLabel>
                    {grupo.motivos.map((m) => (
                      <SelectItem key={m} value={m}>
                        {MOTIVO_CIERRE_LABELS[m]}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        <FieldError errors={[errors.motivo_cierre]} />
      </Field>
      <Field data-invalid={!!errors.fecha_cierre}>
        <FieldLabel htmlFor="fecha_cierre">Fecha de cierre{ast}</FieldLabel>
        <Input
          id="fecha_cierre"
          type="date"
          max={todayApi()}
          disabled={disabled}
          aria-invalid={!!errors.fecha_cierre}
          {...form.register(name('fecha_cierre'))}
        />
        <FieldDescription>
          {sinDesenlace(motivo)
            ? `Última fecha con noticias del embarazo${ultimoControl ? ` (último control: ${formatDate(ultimoControl)})` : ''}.`
            : 'Fecha del desenlace.'}
        </FieldDescription>
        <FieldError errors={[errors.fecha_cierre]} />
      </Field>
      <Field data-invalid={!!errors.observaciones_cierre}>
        <FieldLabel htmlFor="observaciones_cierre">
          Observaciones del cierre{motivo === 'otro' ? ' *' : ''}
        </FieldLabel>
        <Textarea
          id="observaciones_cierre"
          rows={3}
          maxLength={5000}
          disabled={disabled}
          aria-invalid={!!errors.observaciones_cierre}
          {...form.register(name('observaciones_cierre'))}
        />
        {motivo === 'otro' && <FieldDescription>Describa el motivo de cierre.</FieldDescription>}
        <FieldError errors={[errors.observaciones_cierre]} />
      </Field>
    </>
  )
}
