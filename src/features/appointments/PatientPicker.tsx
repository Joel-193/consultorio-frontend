import { CheckIcon, ChevronsUpDownIcon, Loader2Icon, SearchIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { DebouncedInput } from '@/components/data-table/DebouncedInput'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { usePatient, usePatients } from '@/features/patients/api'
import { cn } from '@/lib/utils'
import type { Patient } from '@/types/patient'

const SIN_FILTROS = { numero_historia: '', cedula: '', estado_civil: '' }

interface PatientPickerProps {
  id?: string
  /** Id del paciente elegido (o null). */
  value: number | null
  onChange: (patient: Patient | null) => void
  placeholder?: string
  /** Muestra una × para quitar la selección (filtros). */
  clearable?: boolean
  invalid?: boolean
  className?: string
}

/** Buscador de pacientes (`GET /patients?search=`) en una ventana desplegable. */
export function PatientPicker({
  id,
  value,
  onChange,
  placeholder = 'Buscar paciente…',
  clearable = false,
  invalid,
  className,
}: PatientPickerProps) {
  const [open, setOpen] = useState(false)
  const selected = usePatient(value ?? 0)

  const label = selected.data
    ? `${selected.data.apellidos} ${selected.data.nombres}`
    : value
      ? selected.isError
        ? 'Paciente no encontrado'
        : 'Cargando…'
      : placeholder

  return (
    <div className={cn('flex gap-1', className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-invalid={invalid}
            className="min-w-0 flex-1 justify-between font-normal"
          >
            <span className={cn('truncate', !value && 'text-muted-foreground')}>{label}</span>
            <ChevronsUpDownIcon className="opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-72 p-2">
          {/* Solo se monta (y consulta la API) mientras la ventana está abierta. */}
          <PatientResults
            value={value}
            onPick={(patient) => {
              onChange(patient)
              setOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>
      {clearable && value !== null && (
        <Button type="button" variant="ghost" size="icon" aria-label="Quitar paciente" onClick={() => onChange(null)}>
          <XIcon />
        </Button>
      )}
    </div>
  )
}

function PatientResults({ value, onPick }: { value: number | null; onPick: (patient: Patient) => void }) {
  const [search, setSearch] = useState('')
  const results = usePatients({ filters: { search, ...SIN_FILTROS }, sort: 'apellidos', page: 1, perPage: 8 })
  const patients = results.data?.data ?? []
  const total = results.data?.meta.total ?? 0

  return (
    <>
      <DebouncedInput
        autoFocus
        type="search"
        icon={results.isFetching ? <Loader2Icon className="animate-spin" /> : <SearchIcon />}
        value={search}
        onChange={setSearch}
        placeholder="Nombre, cédula o n.º de historia"
        aria-label="Buscar paciente"
        className="h-9"
      />
      <ul role="listbox" aria-label="Pacientes" className="mt-2 max-h-64 space-y-0.5 overflow-y-auto">
        {patients.map((patient) => (
          <li key={patient.id}>
            <button
              type="button"
              role="option"
              aria-selected={patient.id === value}
              onClick={() => onPick(patient)}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:outline-none"
            >
              <CheckIcon className={cn('size-4 shrink-0', patient.id === value ? 'opacity-100' : 'opacity-0')} />
              <span className="min-w-0">
                <span className="block truncate font-medium">
                  {patient.apellidos} {patient.nombres}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  CI {patient.cedula} · {patient.numero_historia}
                </span>
              </span>
            </button>
          </li>
        ))}
        {results.isLoading && <li className="px-2 py-4 text-center text-sm text-muted-foreground">Buscando…</li>}
        {!results.isLoading && patients.length === 0 && (
          <li className="px-2 py-4 text-center text-sm text-muted-foreground">
            {results.isError ? 'No se pudo buscar. Intente de nuevo.' : 'Ningún paciente coincide.'}
          </li>
        )}
      </ul>
      {total > patients.length && (
        <p className="px-2 pt-2 text-xs text-muted-foreground">
          Se muestran {patients.length} de {total}. Escriba más para afinar la búsqueda.
        </p>
      )}
    </>
  )
}
