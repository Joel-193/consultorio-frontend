import { CalendarOffIcon, PlusIcon, SearchIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { useAuth } from '@/auth/useAuth'
import { DebouncedInput } from '@/components/data-table/DebouncedInput'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { navItem, navLabel } from '@/layouts/navigation'
import { todayApi } from '@/lib/dates'
import type { EstadoBloqueo, ScheduleBlock, TipoBloqueo } from '@/types/appointment'
import type { User } from '@/types/user'
import { AffectedAppointmentsDialog } from './AffectedAppointmentsDialog'
import { type BlockFilters, useScheduleBlocks } from './api'
import { BlockCard } from './BlockCard'
import { BlockSheet } from './BlockSheet'
import { absenceSummary, type AffectedCita, weekRange } from './schedule-utils'

const DESCRIPCION: Record<User['rol'], string> = {
  admin: 'Cierres del consultorio (feriados, vacaciones) y, a la derecha, las ausencias del doctor.',
  medico: 'Cierres del consultorio y sus bloqueos de agenda: salidas, reuniones, congresos.',
  secretaria: 'Cierres del consultorio y ausencias del doctor de hoy y de esta semana.',
}

/**
 * `/schedule/blocks`: un módulo, dos tipos de bloqueo y tres vistas.
 * - Admin («Días no laborables»): gestiona cierres; supervisa las ausencias del doctor (solo lectura, con filtros).
 * - Médico («Bloqueo de agenda»): ve los cierres; gestiona sus ausencias.
 * - Secretaria («Días no laborables»): solo lectura; cierres y ausencias de hoy o de la semana.
 */
export function BlocksPage() {
  const { user } = useAuth()
  const rol = user?.rol
  const [sheet, setSheet] = useState<{ tipo: TipoBloqueo; block?: ScheduleBlock } | null>(null)
  const [afectadas, setAfectadas] = useState<AffectedCita[] | null>(null)
  const edit = (block: ScheduleBlock) => setSheet({ tipo: block.tipo, block })

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader title={navLabel(navItem('/schedule/blocks'), rol)} description={rol && DESCRIPCION[rol]} />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <ClosuresSection
          canManage={rol === 'admin'}
          showPending={rol !== 'admin'}
          onNew={() => setSheet({ tipo: 'cierre_consultorio' })}
          onEdit={edit}
        />
        {rol === 'admin' && <AdminAbsencesSection />}
        {rol === 'medico' && user && (
          <DoctorAbsencesSection userId={user.id} onNew={() => setSheet({ tipo: 'ausencia_medico' })} onEdit={edit} />
        )}
        {rol === 'secretaria' && <WeekAbsencesSection />}
      </div>
      <BlockSheet
        open={sheet !== null}
        tipo={sheet?.tipo ?? 'cierre_consultorio'}
        block={sheet?.block}
        onClose={() => setSheet(null)}
        onSaved={(citas) => {
          if (citas.length > 0) setAfectadas(citas)
          else toast.success('Bloqueo guardado. No hay citas por reprogramar.')
        }}
      />
      <AffectedAppointmentsDialog citas={afectadas} title="Bloqueo guardado" causa="bloqueo" onClose={() => setAfectadas(null)} />
    </div>
  )
}

interface SectionProps {
  title: string
  description: string
  action?: ReactNode
  children: ReactNode
}

function Section({ title, description, action, children }: SectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  )
}

interface BlockListProps {
  query: ReturnType<typeof useScheduleBlocks>
  /** Para filtrar en el cliente (p. ej. solo las ausencias propias). */
  filter?: (block: ScheduleBlock) => boolean
  empty: string
  render: (block: ScheduleBlock) => ReactNode
}

/** Estados de carga, error y vacío de una lista de bloqueos. */
function BlockList({ query, filter, empty, render }: BlockListProps) {
  if (query.isError && !query.data) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
  if (!query.data) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    )
  }
  const blocks = filter ? query.data.filter(filter) : query.data
  if (blocks.length === 0) return <EmptyState icon={CalendarOffIcon} title={empty} />
  return <ul className="space-y-2">{blocks.map(render)}</ul>
}

interface ClosuresSectionProps {
  canManage: boolean
  showPending: boolean
  onNew: () => void
  onEdit: (block: ScheduleBlock) => void
}

function ClosuresSection({ canManage, showPending, onNew, onEdit }: ClosuresSectionProps) {
  const query = useScheduleBlocks({ tipo: 'cierre_consultorio' })
  return (
    <Section
      title="Cierres del consultorio"
      description="Feriados, vacaciones y otros días completos sin atención."
      action={
        canManage && (
          <Button size="sm" onClick={onNew}>
            <PlusIcon />
            Nuevo cierre
          </Button>
        )
      }
    >
      <BlockList
        query={query}
        empty="No hay cierres próximos"
        render={(block) => (
          <BlockCard key={block.id} block={block} canManage={canManage} showPending={showPending} onEdit={onEdit} />
        )}
      />
    </Section>
  )
}

interface DoctorAbsencesSectionProps {
  userId: number
  onNew: () => void
  onEdit: (block: ScheduleBlock) => void
}

function DoctorAbsencesSection({ userId, onNew, onEdit }: DoctorAbsencesSectionProps) {
  const query = useScheduleBlocks({ tipo: 'ausencia_medico' })
  return (
    <Section
      title="Mis bloqueos de agenda"
      description="Por días completos o por horas. Al crear uno se avisa a la secretaria."
      action={
        <Button size="sm" onClick={onNew}>
          <PlusIcon />
          Nuevo bloqueo
        </Button>
      }
    >
      <BlockList
        query={query}
        filter={(block) => block.registrado_por?.id === userId}
        empty="No tiene bloqueos próximos"
        render={(block) => <BlockCard key={block.id} block={block} canManage showPending onEdit={onEdit} />}
      />
    </Section>
  )
}

const ESTADOS: { value: EstadoBloqueo | 'todos'; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'proximo', label: 'Próximas' },
  { value: 'en_curso', label: 'En curso' },
  { value: 'pasado', label: 'Pasadas' },
]

/** Admin: supervisa las ausencias del doctor (solo lectura). Búsqueda por motivo, rango de fechas y estado en la API. */
function AdminAbsencesSection() {
  const [search, setSearch] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [estado, setEstado] = useState<EstadoBloqueo | 'todos'>('todos')
  const filtros: BlockFilters = {
    tipo: 'ausencia_medico',
    ...(search && { search }),
    ...(from && { from }),
    ...(to && to >= from && { to }),
    ...(estado !== 'todos' && { estado }),
  }
  const query = useScheduleBlocks(filtros)
  const hayFiltros = !!(search || from || to || estado !== 'todos')

  return (
    <Section
      title="Ausencias del doctor"
      description="Solo lectura. Sin filtros se muestran las actuales y próximas; use «Pasadas» o «Desde» para el historial."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <DebouncedInput
            type="search"
            icon={<SearchIcon />}
            value={search}
            onChange={setSearch}
            placeholder="Buscar por motivo"
            aria-label="Buscar por motivo"
          />
        </div>
        <Field>
          <FieldLabel htmlFor="aus-desde">Desde</FieldLabel>
          <Input id="aus-desde" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="aus-hasta">Hasta</FieldLabel>
          <Input id="aus-hasta" type="date" min={from || undefined} value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="aus-estado">Estado</FieldLabel>
          <Select value={estado} onValueChange={(value) => setEstado(value as EstadoBloqueo | 'todos')}>
            <SelectTrigger id="aus-estado" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ESTADOS.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {hayFiltros && (
          <Button
            variant="ghost"
            className="self-end"
            onClick={() => {
              setSearch('')
              setFrom('')
              setTo('')
              setEstado('todos')
            }}
          >
            Limpiar filtros
          </Button>
        )}
      </div>
      <BlockList
        query={query}
        empty={hayFiltros ? 'Ninguna ausencia coincide con los filtros' : 'No hay ausencias próximas'}
        render={(block) => <BlockCard key={block.id} block={block} canManage={false} showPending={false} showAuthor />}
      />
    </Section>
  )
}

/** Secretaria: ausencias del doctor de hoy o de esta semana, con las citas por reprogramar. */
function WeekAbsencesSection() {
  const [rango, setRango] = useState<'hoy' | 'semana'>('hoy')
  const hoy = todayApi()
  const semana = weekRange(hoy)
  const query = useScheduleBlocks({
    tipo: 'ausencia_medico',
    from: rango === 'hoy' ? hoy : semana.from,
    to: rango === 'hoy' ? hoy : semana.to,
  })

  return (
    <Section
      title="Ausencias del doctor"
      description="Esas horas no se ofrecen al agendar."
      action={
        <div role="group" aria-label="Rango" className="inline-flex rounded-lg bg-muted p-1 text-muted-foreground">
          {(['hoy', 'semana'] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={rango === value}
              onClick={() => setRango(value)}
              className={
                rango === value
                  ? 'h-7 rounded-md bg-background px-3 text-sm font-medium text-foreground shadow-sm'
                  : 'h-7 rounded-md px-3 text-sm font-medium hover:text-foreground'
              }
            >
              {value === 'hoy' ? 'Hoy' : 'Esta semana'}
            </button>
          ))}
        </div>
      }
    >
      <BlockList
        query={query}
        empty={rango === 'hoy' ? 'El doctor no tiene ausencias hoy' : 'El doctor no tiene ausencias esta semana'}
        render={(block) => (
          <BlockCard key={block.id} block={block} title={absenceSummary(block, hoy)} canManage={false} showPending />
        )}
      />
    </Section>
  )
}

