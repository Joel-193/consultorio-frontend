import { CalendarOffIcon, Loader2Icon, PlusIcon, RotateCwIcon, SearchIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { useAuth } from '@/auth/useAuth'
import { DebouncedInput } from '@/components/data-table/DebouncedInput'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { navItem, navLabel } from '@/layouts/navigation'
import { todayApi } from '@/lib/dates'
import { cn } from '@/lib/utils'
import type { EstadoBloqueo, ScheduleBlock, TipoBloqueo } from '@/types/appointment'
import type { Rol } from '@/types/user'
import { AffectedAppointmentsDialog } from './AffectedAppointmentsDialog'
import { type BlockFilters, type PeriodoBloqueo, useBlockPages } from './api'
import { BlockCard } from './BlockCard'
import { BlockSheet } from './BlockSheet'
import { absenceSummary, type AffectedCita } from './schedule-utils'

const DESCRIPCION: Record<Rol, string> = {
  admin: 'Cierres del consultorio (feriados, vacaciones) y, a la derecha, las ausencias del doctor.',
  medico: 'Cierres del consultorio y sus bloqueos de agenda: salidas, reuniones, congresos.',
  secretaria: 'Cierres del consultorio y ausencias del doctor.',
}

/**
 * `/schedule/blocks`: un módulo, dos tipos de bloqueo y tres vistas.
 * - Admin («Días no laborables»): gestiona cierres; consulta las ausencias del doctor (solo lectura, al buscar).
 * - Médico («Bloqueo de agenda»): ve los cierres; gestiona sus bloqueos y revisa su historial.
 * - Secretaria («Días no laborables»): solo lectura; cierres y ausencias de hoy, la semana o el mes.
 *
 * En PC la página ocupa el alto de la pantalla y cada panel tiene su propio scroll; en celular los paneles se apilan
 * y cada uno ocupa el alto de la pantalla. Cada lista pide a la API solo lo que muestra, de 10 en 10.
 */
export function BlocksPage() {
  const { user } = useAuth()
  const rol = user?.rol
  const [sheet, setSheet] = useState<{ tipo: TipoBloqueo; block?: ScheduleBlock } | null>(null)
  const [afectadas, setAfectadas] = useState<AffectedCita[] | null>(null)
  const edit = (block: ScheduleBlock) => setSheet({ tipo: block.tipo, block })

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col lg:h-[calc(100dvh-7.5rem)]">
      <PageHeader title={navLabel(navItem('/schedule/blocks'), rol)} description={rol && DESCRIPCION[rol]} />
      <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-2">
        {rol === 'admin' ? (
          <>
            <AdminClosuresPanel onNew={() => setSheet({ tipo: 'cierre_consultorio' })} onEdit={edit} />
            <AdminAbsencesPanel />
          </>
        ) : (
          <>
            <ClosuresPanel showPending />
            {rol === 'medico' && <DoctorAbsencesPanel onNew={() => setSheet({ tipo: 'ausencia_medico' })} onEdit={edit} />}
            {rol === 'secretaria' && <SecretaryAbsencesPanel />}
          </>
        )}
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

interface PanelProps {
  title: string
  description: string
  action?: ReactNode
  /** Búsqueda, filtros o pestañas, fijos sobre la lista. */
  toolbar?: ReactNode
  children: ReactNode
}

/** Panel de alto completo: encabezado y filtros fijos; la lista ocupa el resto con scroll propio. */
function Panel({ title, description, action, toolbar, children }: PanelProps) {
  return (
    <Card className="h-[calc(100dvh-7.5rem)] min-h-0 gap-3 lg:h-auto">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
        {toolbar}
        {children}
      </CardContent>
    </Card>
  )
}

interface BlockScrollerProps {
  query: ReturnType<typeof useBlockPages>
  /** Tarjetas visibles a la vez; el resto, con scroll dentro del panel. */
  perView: 2 | 3
  empty: string
  /** Si viene, la lista no se muestra y se ve este texto (p. ej. antes de buscar o después de «Limpiar»). */
  idle?: string
  render: (block: ScheduleBlock, style: React.CSSProperties) => ReactNode
}

/**
 * Lista con scroll vertical propio. Cada tarjeta mide al menos 1/N del alto visible (`cqh`: alto del contenedor),
 * así se ven N a la vez. Al final, «Cargar más» pide la página siguiente a la API.
 */
function BlockScroller({ query, perView, empty, idle, render }: BlockScrollerProps) {
  const blocks = query.data?.pages.flatMap((page) => page.data)
  const style = { minHeight: `calc((100cqh - ${(perView - 1) * 0.5}rem) / ${perView})` }

  let content: ReactNode
  if (idle) content = <EmptyState icon={SearchIcon} title={idle} />
  else if (query.isError && !query.data) {
    content = <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
  } else if (!blocks) {
    content = (
      <div className="space-y-2">
        {Array.from({ length: perView }, (_, i) => (
          <Skeleton key={i} style={style} className="w-full" />
        ))}
      </div>
    )
  } else if (blocks.length === 0) content = <EmptyState icon={CalendarOffIcon} title={empty} />
  else {
    content = (
      <>
        <ul className="space-y-2">{blocks.map((block) => render(block, style))}</ul>
        {query.hasNextPage && (
          <Button
            variant="outline"
            size="sm"
            className="mt-2 w-full"
            disabled={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {query.isFetchingNextPage && <Loader2Icon className="animate-spin" />}
            Cargar más
          </Button>
        )}
      </>
    )
  }

  return (
    <div
      className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1', query.isFetching && query.data && 'opacity-70')}
      style={{ containerType: 'size' }}
    >
      {content}
    </div>
  )
}

interface SegmentedProps<T extends string> {
  label: string
  options: { value: T; label: string }[]
  value: T | null
  /** Pulsar la opción activa la quita si `allowNone` (vuelve a lo de por defecto). */
  onChange: (value: T | null) => void
  allowNone?: boolean
}

/** Etiquetas o pestañas de una sola elección. */
function Segmented<T extends string>({ label, options, value, onChange, allowNone }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1 rounded-lg bg-muted p-1 text-muted-foreground">
      {options.map((option) => {
        const active = value === option.value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(active && allowNone ? null : option.value)}
            className={cn(
              'h-7 flex-1 rounded-md px-2.5 text-sm font-medium whitespace-nowrap transition-colors',
              active ? 'bg-background text-foreground shadow-sm' : 'hover:text-foreground',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

/** «Recargar»: vuelve a pedir la lista a la API con los mismos filtros. */
function RefreshButton({ query, disabled }: { query: ReturnType<typeof useBlockPages>; disabled?: boolean }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      aria-label="Recargar"
      title="Recargar"
      disabled={disabled || query.isFetching}
      onClick={() => void query.refetch()}
    >
      <RotateCwIcon className={cn(query.isFetching && 'animate-spin')} />
    </Button>
  )
}

/** Período que la API eligió con `periodo=auto` (el primero con datos), o el primero de la lista mientras carga. */
function autoPeriod<T extends string>(query: ReturnType<typeof useBlockPages>, fallback: T): T {
  return (query.data?.pages[0]?.periodo as T | undefined) ?? fallback
}

const PERIODOS: { value: PeriodoBloqueo; label: string }[] = [
  { value: '1m', label: '1 mes' },
  { value: '3m', label: '3 meses' },
  { value: '6m', label: '6 meses' },
  { value: '1a', label: '1 año' },
]

/** Búsqueda por motivo y etiquetas de período (sin etiqueta, lo de por defecto). */
function SearchAndPeriod({
  search,
  onSearch,
  periodo,
  onPeriodo,
  hacia,
  allowNone = false,
}: {
  search: string
  onSearch: (value: string) => void
  periodo: PeriodoBloqueo | null
  onPeriodo: (value: PeriodoBloqueo | null) => void
  hacia: 'adelante' | 'atras'
  /** Pulsar la etiqueta activa la quita (vuelve a lo de por defecto). */
  allowNone?: boolean
}) {
  return (
    <div className="space-y-2">
      <DebouncedInput
        type="search"
        icon={<SearchIcon />}
        value={search}
        onChange={onSearch}
        placeholder="Buscar por motivo"
        aria-label="Buscar por motivo"
      />
      <Segmented
        label={hacia === 'adelante' ? 'Período desde hoy' : 'Período hasta hoy'}
        options={PERIODOS}
        value={periodo}
        onChange={onPeriodo}
        allowNone={allowNone}
      />
    </div>
  )
}

/**
 * Médico y secretaria: cierres de solo lectura, desde hoy hacia adelante. Mientras la persona no elija una etiqueta,
 * la API muestra el primer período con cierres (1 mes, 3 meses, 6 meses, 1 año) o, si no hay ninguno, 1 mes.
 */
function ClosuresPanel({ showPending }: { showPending: boolean }) {
  const [search, setSearch] = useState('')
  const [periodo, setPeriodo] = useState<PeriodoBloqueo | null>(null)
  const query = useBlockPages({
    tipo: 'cierre_consultorio',
    hacia: 'adelante',
    ...(search && { search }),
    ...(periodo ? { periodo } : { periodo: 'auto', periodos: '1m,3m,6m,1a' }),
  })
  const visible = periodo ?? autoPeriod<PeriodoBloqueo>(query, '1m')

  return (
    <Panel
      title="Cierres del consultorio"
      description="Feriados, vacaciones y otros cierres desde hoy."
      action={<RefreshButton query={query} />}
      toolbar={<SearchAndPeriod search={search} onSearch={setSearch} periodo={visible} onPeriodo={setPeriodo} hacia="adelante" />}
    >
      <BlockScroller
        query={query}
        perView={3}
        empty={search ? 'Ningún cierre coincide' : 'No hay cierres en el próximo año'}
        render={(block, style) => (
          <BlockCard key={block.id} block={block} style={style} canManage={false} showPending={showPending} />
        )}
      />
    </Panel>
  )
}

/** Médico: «Mis bloqueos» (próximos y en curso, gestionables) e «Historial de ausencias» (terminadas, solo lectura). */
function DoctorAbsencesPanel({ onNew, onEdit }: { onNew: () => void; onEdit: (block: ScheduleBlock) => void }) {
  const [tab, setTab] = useState<'mis' | 'historial'>('mis')
  const [search, setSearch] = useState('')
  const [periodo, setPeriodo] = useState<PeriodoBloqueo | null>(null)
  const actuales = useBlockPages({ tipo: 'ausencia_medico', mias: 1, estado: 'vigente' }, tab === 'mis')
  const historial = useBlockPages(
    {
      tipo: 'ausencia_medico',
      mias: 1,
      estado: 'pasado',
      ...(search && { search }),
      // Sin búsqueda ni etiqueta: el último mes. Al buscar sin etiqueta, todo el historial.
      ...(periodo ? { periodo, hacia: 'atras' } : search ? {} : { periodo: '1m', hacia: 'atras' }),
    },
    tab === 'historial',
  )

  return (
    <Panel
      title="Mis bloqueos de agenda"
      description={
        tab === 'mis'
          ? 'Por días completos o por horas. Al crear uno se avisa a la secretaria.'
          : 'Ausencias ya terminadas, solo lectura. Por defecto, el último mes.'
      }
      action={
        <div className="flex items-center gap-2">
          <RefreshButton query={tab === 'mis' ? actuales : historial} />
          {tab === 'mis' && (
            <Button size="sm" onClick={onNew}>
              <PlusIcon />
              Nuevo bloqueo
            </Button>
          )}
        </div>
      }
      toolbar={
        <>
          <Segmented
            label="Vista"
            options={[
              { value: 'mis', label: 'Mis bloqueos' },
              { value: 'historial', label: 'Historial de ausencias' },
            ]}
            value={tab}
            onChange={(value) => value && setTab(value)}
          />
          {tab === 'historial' && (
            <SearchAndPeriod search={search} onSearch={setSearch} periodo={periodo} onPeriodo={setPeriodo} hacia="atras" allowNone />
          )}
        </>
      }
    >
      {tab === 'mis' ? (
        <BlockScroller
          key="mis"
          query={actuales}
          perView={3}
          empty="No tiene bloqueos próximos"
          render={(block, style) => <BlockCard key={block.id} block={block} style={style} canManage showPending onEdit={onEdit} />}
        />
      ) : (
        <BlockScroller
          key="historial"
          query={historial}
          perView={3}
          empty={search || periodo ? 'Ninguna ausencia coincide' : 'No hay ausencias terminadas en el último mes'}
          render={(block, style) => <BlockCard key={block.id} block={block} style={style} canManage={false} showPending={false} />}
        />
      )}
    </Panel>
  )
}

const RANGOS: { value: 'hoy' | 'semana' | 'mes'; label: string }[] = [
  { value: 'hoy', label: 'Día' },
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mes' },
]

const RANGO_TEXTO = { hoy: 'hoy', semana: 'de hoy a 7 días', mes: 'de este mes' } as const

type Rango = (typeof RANGOS)[number]['value']

/**
 * Secretaria: ausencias del doctor de hoy, de los próximos 7 días o del mes actual. Mientras no elija, la API muestra
 * el primero de Día, Semana y Mes que tenga ausencias; si ninguno tiene, Día.
 */
function SecretaryAbsencesPanel() {
  const [elegido, setElegido] = useState<Rango | null>(null)
  const query = useBlockPages({
    tipo: 'ausencia_medico',
    ...(elegido ? { periodo: elegido } : { periodo: 'auto', periodos: 'hoy,semana,mes' }),
  })
  const rango = elegido ?? autoPeriod<Rango>(query, 'hoy')
  const hoy = todayApi()

  return (
    <Panel
      title="Ausencias del doctor"
      description={`Ausencias ${RANGO_TEXTO[rango]}. Esas horas no se ofrecen al agendar.`}
      action={<RefreshButton query={query} />}
      toolbar={<Segmented label="Rango" options={RANGOS} value={rango} onChange={(value) => value && setElegido(value)} />}
    >
      <BlockScroller
        query={query}
        perView={3}
        empty={`El doctor no tiene ausencias ${RANGO_TEXTO[rango]}`}
        render={(block, style) => (
          <BlockCard key={block.id} block={block} style={style} title={block.fecha_inicio <= hoy && block.fecha_fin >= hoy ? absenceSummary(block, hoy) : `Doctor ausente · ${block.motivo}`} canManage={false} showPending />
        )}
      />
    </Panel>
  )
}

const ESTADOS: { value: EstadoBloqueo | 'todos'; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'proximo', label: 'Próximos' },
  { value: 'en_curso', label: 'En curso' },
  { value: 'pasado', label: 'Pasados' },
]

interface AdminFilterValues {
  search: string
  from: string
  to: string
  estado: EstadoBloqueo | 'todos'
}

const SIN_FILTROS: AdminFilterValues = { search: '', from: '', to: '', estado: 'todos' }

/** Filtros aplicados con «Buscar». «Todos» pide cualquier estado y, sin fechas, sin límite de fechas. */
function toApiFilters(tipo: TipoBloqueo, f: AdminFilterValues): BlockFilters {
  return {
    tipo,
    estado: f.estado,
    ...(f.search && { search: f.search }),
    ...(f.from && { from: f.from }),
    ...(f.to && (!f.from || f.to >= f.from) && { to: f.to }),
  }
}

interface AdminFiltersProps {
  idPrefix: string
  values: AdminFilterValues
  onChange: (values: AdminFilterValues) => void
  /** «Buscar» (también con Enter): aplica los filtros escritos. */
  onSearch: () => void
  /** «Limpiar»: vuelve a la vista inicial del panel. */
  onClear: () => void
  query: ReturnType<typeof useBlockPages>
  /** Recargar no tiene sentido antes de la primera búsqueda. */
  canRefresh: boolean
}

/** Búsqueda por motivo, rango de fechas y estado del admin, con «Buscar», «Limpiar» y «Recargar». */
function AdminFilters({ idPrefix, values, onChange, onSearch, onClear, query, canRefresh }: AdminFiltersProps) {
  return (
    <form
      className="grid grid-cols-2 gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        onSearch()
      }}
    >
      <div className="relative col-span-2">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={values.search}
          onChange={(e) => onChange({ ...values, search: e.target.value })}
          placeholder="Buscar por motivo"
          aria-label="Buscar por motivo"
          className="pl-8"
        />
      </div>
      <label className="space-y-1 text-xs font-medium text-muted-foreground">
        Desde
        <Input type="date" value={values.from} onChange={(e) => onChange({ ...values, from: e.target.value })} />
      </label>
      <label className="space-y-1 text-xs font-medium text-muted-foreground">
        Hasta
        <Input
          type="date"
          min={values.from || undefined}
          value={values.to}
          onChange={(e) => onChange({ ...values, to: e.target.value })}
        />
      </label>
      <Select value={values.estado} onValueChange={(estado) => onChange({ ...values, estado: estado as AdminFilterValues['estado'] })}>
        <SelectTrigger id={`${idPrefix}-estado`} aria-label="Estado" className="w-full">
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
      <div className="flex gap-2">
        <Button type="submit" className="flex-1">
          <SearchIcon />
          Buscar
        </Button>
        <Button type="button" variant="outline" onClick={onClear}>
          Limpiar
        </Button>
        <RefreshButton query={query} disabled={!canRefresh} />
      </div>
    </form>
  )
}

/** Admin: cierres con búsqueda y filtros en la API. Sin filtros, los del mes actual. */
function AdminClosuresPanel({ onNew, onEdit }: { onNew: () => void; onEdit: (block: ScheduleBlock) => void }) {
  const [borrador, setBorrador] = useState(SIN_FILTROS)
  // null: vista inicial, los cierres del mes actual. Tras «Buscar», los filtros aplicados.
  const [filtros, setFiltros] = useState<AdminFilterValues | null>(null)
  const query = useBlockPages(filtros ? toApiFilters('cierre_consultorio', filtros) : { tipo: 'cierre_consultorio' })
  const hayFiltros = filtros !== null

  return (
    <Panel
      title="Cierres del consultorio"
      description={hayFiltros ? 'Resultado de la búsqueda: primero los actuales y próximos.' : 'Cierres de este mes. Pulse «Buscar» para ver todos o filtrar.'}
      action={
        <Button size="sm" onClick={onNew}>
          <PlusIcon />
          Nuevo cierre
        </Button>
      }
      toolbar={
        <AdminFilters
          idPrefix="cierres"
          values={borrador}
          onChange={setBorrador}
          onSearch={() => setFiltros({ ...borrador, search: borrador.search.trim() })}
          onClear={() => {
            setBorrador(SIN_FILTROS)
            setFiltros(null)
          }}
          query={query}
          canRefresh
        />
      }
    >
      <BlockScroller
        query={query}
        perView={2}
        empty={hayFiltros ? 'Ningún cierre coincide con la búsqueda' : 'No hay cierres este mes'}
        render={(block, style) => (
          <BlockCard key={block.id} block={block} style={style} canManage showPending={false} onEdit={onEdit} />
        )}
      />
    </Panel>
  )
}

/** Admin: ausencias del doctor, solo lectura. No consulta nada hasta pulsar «Buscar». */
function AdminAbsencesPanel() {
  const [borrador, setBorrador] = useState(SIN_FILTROS)
  const [aplicados, setAplicados] = useState<AdminFilterValues | null>(null)
  const query = useBlockPages(toApiFilters('ausencia_medico', aplicados ?? SIN_FILTROS), aplicados !== null)

  return (
    <Panel
      title="Ausencias del doctor"
      description="Solo lectura. Sin filtros, «Buscar» trae todas: primero las actuales y próximas."
      toolbar={
        <AdminFilters
          idPrefix="ausencias"
          values={borrador}
          onChange={setBorrador}
          onSearch={() => setAplicados({ ...borrador, search: borrador.search.trim() })}
          onClear={() => {
            setBorrador(SIN_FILTROS)
            setAplicados(null)
          }}
          query={query}
          canRefresh={aplicados !== null}
        />
      }
    >
      <BlockScroller
        query={query}
        perView={2}
        idle={aplicados === null ? 'Usa la búsqueda para ver las ausencias' : undefined}
        empty="Ninguna ausencia coincide con la búsqueda"
        render={(block, style) => (
          <BlockCard key={block.id} block={block} style={style} canManage={false} showPending={false} showAuthor />
        )}
      />
    </Panel>
  )
}
