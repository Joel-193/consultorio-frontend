import type { DateSelectInfo, DateSpanApi, DatesSetInfo, EventClickInfo, EventDropInfo } from '@fullcalendar/react'
import { CalendarOffIcon, Loader2Icon, PlusIcon } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { EventCalendar } from '@/components/event-calendar/event-calendar'
import type { CalendarViewOption } from '@/components/event-calendar/event-calendar-toolbar'
import { ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useIsMobile } from '@/hooks/use-mobile'
import { ApiError } from '@/lib/api'
import { addDaysApi, formatDate, formatDateLong, minutesToTime, nowInZone, ZONA_HORARIA, zonedDate } from '@/lib/dates'
import type { Appointment } from '@/types/appointment'
import {
  addMinutesToTime,
  blockLabel,
  blocksInRange,
  buildEvents,
  gridBounds,
  SLOT_MINUTES,
  toBusinessHours,
  wallClock,
  type CitaEventProps,
} from './agenda-utils'
import { useAgenda, useRefreshAppointments, useRescheduleAppointment, useToReschedule } from './api'
import { AppointmentSheet } from './AppointmentSheet'
import { AppointmentsTabs } from './AppointmentsTabs'
import { TodayAbsencesNotice } from '@/features/schedule/TodayAbsencesNotice'
import { AppointmentStatusLegend } from './status'

/** PC: semana (inicial), día y mes. */
const DESKTOP_VIEWS: CalendarViewOption[] = [
  { view: 'timeGridWeek', label: 'Semana' },
  { view: 'timeGridDay', label: 'Día' },
  { view: 'dayGridMonth', label: 'Mes' },
]
/** Móvil: lista del día (inicial), día y mes. */
const MOBILE_VIEWS: CalendarViewOption[] = [
  { view: 'listDay', label: 'Lista' },
  { view: 'timeGridDay', label: 'Día' },
  { view: 'dayGridMonth', label: 'Mes' },
]
const ALL_VIEWS = new Set([...DESKTOP_VIEWS, ...MOBILE_VIEWS].map((v) => v.view))

const HORA_24 = { hour: '2-digit', minute: '2-digit', hour12: false } as const

/** En la vista de mes, el motivo del bloqueo va al pie de la celda para no tapar el número del día. */
const VIEW_OPTIONS = {
  dayGrid: { backgroundEventTitleClass: 'absolute inset-x-0 bottom-0 truncate px-1.5 pb-1 text-xxs italic opacity-70' },
}

interface PendingDrop {
  cita: Appointment
  fecha: string
  hora: string
  revert: () => void
}

interface VisibleRange {
  from: string
  to: string
  viewType: string
  /** Fecha de referencia de la vista (para la URL). */
  date: string
}

const nowKey = () => {
  const now = nowInZone()
  return `${now.date}T${now.time}`
}

/**
 * `/appointments`: calendario de citas, bloqueos y horario de atención.
 * La vista y la fecha se leen de la URL solo al montar. Con `state.irA` (p. ej. «Ver en la agenda» de la campana)
 * se vuelve a montar para ir a esa fecha aunque la agenda ya esté abierta.
 */
export function AgendaPage() {
  const irA = (useLocation().state as { irA?: number } | null)?.irA
  const [ultimoIrA, setUltimoIrA] = useState(irA)
  const [montaje, setMontaje] = useState(0)
  if (irA !== undefined && irA !== ultimoIrA) {
    setUltimoIrA(irA)
    setMontaje(montaje + 1)
  }
  return <AgendaView key={montaje} />
}

function AgendaView() {
  const { user } = useAuth()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const canManage = can.manageAppointments(user?.rol)
  const from = location.pathname + location.search

  // La vista inicial depende del tamaño de pantalla; la URL (?vista=&fecha=) la conserva al volver.
  const [initial] = useState(() => {
    const vista = params.get('vista')
    const fecha = params.get('fecha')
    return {
      view: vista && ALL_VIEWS.has(vista) ? vista : isMobile ? 'listDay' : 'timeGridWeek',
      date: fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : undefined,
    }
  })

  const [range, setRange] = useState<VisibleRange | null>(null)
  const agenda = useAgenda(range && { from: range.from, to: range.to })
  const data = agenda.data
  const slot = `${minutesToTime(SLOT_MINUTES)}:00`

  const [selected, setSelected] = useState<Appointment | null>(null)
  const [drop, setDrop] = useState<PendingDrop | null>(null)
  const reschedule = useRescheduleAppointment()
  const refresh = useRefreshAppointments()

  const viewType = range?.viewType ?? initial.view
  const pendientes = useToReschedule().data
  const porReprogramar = useMemo(() => new Set(pendientes?.map((c) => c.id)), [pendientes])
  const events = useMemo(
    () => buildEvents(data, viewType, canManage, nowInZone(), porReprogramar),
    [data, viewType, canManage, porReprogramar],
  )
  const businessHours = useMemo(() => (data ? toBusinessHours(data) : false), [data])
  const bounds = useMemo(() => gridBounds(data), [data])
  const listBlocks = viewType.startsWith('list') && range ? blocksInRange(data, range.from, range.to) : []

  const handleDatesSet = useCallback(
    (info: DatesSetInfo) => {
      // El fin es exclusivo: el último día visible es el anterior.
      const next = {
        from: wallClock(info.startStr).fecha,
        to: addDaysApi(wallClock(info.endStr).fecha, -1),
        viewType: info.view.type,
        date: zonedDate(info.view.currentStart),
      }
      setRange((prev) =>
        prev && prev.from === next.from && prev.to === next.to && prev.viewType === next.viewType && prev.date === next.date
          ? prev
          : next,
      )
    },
    [],
  )

  // La URL (?vista=&fecha=) se actualiza después del render y solo si cambió: `datesSet` se llama
  // durante el render de FullCalendar, y navegar ahí podía pisar un clic en "Nueva cita".
  const urlVista = params.get('vista')
  const urlFecha = params.get('fecha')
  useEffect(() => {
    if (!range || (urlVista === range.viewType && urlFecha === range.date)) return
    setParams({ vista: range.viewType, fecha: range.date }, { replace: true })
  }, [range, urlVista, urlFecha, setParams])

  /** No se puede soltar ni seleccionar antes de ahora (el resto lo restringen horario y solapes). */
  const isFuture = useCallback((span: DateSpanApi) => {
    const { fecha, hora } = wallClock(span.startStr)
    return `${fecha}T${hora}` >= nowKey()
  }, [])


  const handleSelect = useCallback(
    (info: DateSelectInfo) => {
      info.view.calendar.unselect()
      const { fecha, hora } = wallClock(info.startStr)
      navigate(`/appointments/new?fecha=${fecha}&hora=${hora}`, { state: { from } })
    },
    [navigate, from],
  )

  const handleEventClick = useCallback((info: EventClickInfo) => {
    const props = info.event.extendedProps as Partial<CitaEventProps>
    if (props.tipo === 'cita' && props.cita) setSelected(props.cita)
  }, [])

  const handleEventDrop = useCallback((info: EventDropInfo) => {
    const props = info.event.extendedProps as Partial<CitaEventProps>
    if (props.tipo !== 'cita' || !props.cita) return info.revert()
    setDrop({ cita: props.cita, ...wallClock(info.event.startStr), revert: info.revert })
  }, [])

  const cancelDrop = () => {
    drop?.revert()
    setDrop(null)
  }

  const confirmDrop = async () => {
    if (!drop) return
    try {
      const horaFin = addMinutesToTime(drop.hora, drop.cita.duracion_minutos)
      await reschedule.mutateAsync({ id: drop.cita.id, input: { fecha: drop.fecha, hora_inicio: drop.hora, hora_fin: horaFin } })
      toast.success(`Cita reprogramada al ${formatDate(drop.fecha)} de ${drop.hora} a ${horaFin}.`)
    } catch (error) {
      drop.revert()
      // 422 (horario ocupado, bloqueo...): el mensaje de la API. Los demás ya los muestra el toast global.
      if (error instanceof ApiError && error.isValidation) {
        toast.error(error.fieldError('hora_inicio') ?? error.fieldError('hora_fin') ?? error.fieldError('fecha') ?? error.message)
      }
      // Puede que otro usuario haya cambiado la agenda: se vuelve a consultar.
      void refresh()
    } finally {
      setDrop(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Agenda"
        description="Citas, horario de atención y días no laborables."
        actions={
          <>
            <AppointmentsTabs />
            {canManage && (
              <Button asChild>
                <Link to="/appointments/new" state={{ from }}>
                  <PlusIcon />
                  Nueva cita
                </Link>
              </Button>
            )}
          </>
        }
      />

      {agenda.isError && !data && (
        <div className="mb-4 rounded-xl border bg-card">
          <ErrorState message={agenda.error.message} onRetry={() => void agenda.refetch()} />
        </div>
      )}

      <TodayAbsencesNotice className="mb-3" />

      {listBlocks.length > 0 && (
        <Alert className="mb-3 border-bloqueo/40 bg-bloqueo/10">
          <CalendarOffIcon />
          <AlertTitle>Agenda bloqueada</AlertTitle>
          <AlertDescription>
            <ul>
              {listBlocks.map((b) => (
                <li key={b.id}>
                  {b.fecha_inicio === b.fecha_fin
                    ? formatDate(b.fecha_inicio)
                    : `${formatDate(b.fecha_inicio)} al ${formatDate(b.fecha_fin)}`}
                  : {blockLabel(b)}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <EventCalendar
        viewTabs={isMobile ? MOBILE_VIEWS : DESKTOP_VIEWS}
        initialView={initial.view}
        initialDate={initial.date}
        status={
          agenda.isFetching && (
            <Loader2Icon className="size-4 shrink-0 animate-spin text-muted-foreground" aria-label="Actualizando" />
          )
        }
        timeZone={ZONA_HORARIA}
        views={VIEW_OPTIONS}
        height="auto"
        datesSet={handleDatesSet}
        events={events}
        businessHours={businessHours}
        slotMinTime={bounds.slotMinTime}
        slotMaxTime={bounds.slotMaxTime}
        slotDuration={slot}
        snapDuration={slot}
        defaultTimedEventDuration={slot}
        allDaySlot={false}
        nowIndicator
        navLinks
        dayMaxEvents
        slotHeaderFormat={HORA_24}
        eventTimeFormat={HORA_24}
        noEventsContent="No hay citas en este día."
        eventClick={handleEventClick}
        // Arrastrar: solo citas propias de la secretaria (cada evento trae `startEditable`).
        eventDurationEditable={false}
        eventConstraint="businessHours"
        eventOverlap={false}
        eventAllow={isFuture}
        eventDrop={handleEventDrop}
        // Crear pulsando un espacio libre (en pantallas táctiles: mantener pulsado).
        selectable={canManage && viewType.startsWith('timeGrid')}
        selectMirror
        selectConstraint="businessHours"
        selectOverlap={false}
        selectAllow={isFuture}
        select={handleSelect}
      />

      <AppointmentStatusLegend className="mt-3" />
      {canManage && !isMobile && (
        <p className="mt-1 text-xs text-muted-foreground">
          Pulse un espacio libre para crear una cita o arrastre una cita programada para moverla.
        </p>
      )}

      <AppointmentSheet appointment={selected} onClose={() => setSelected(null)} from={from} />

      <ConfirmDialog
        open={drop !== null}
        onOpenChange={(open) => !open && cancelDrop()}
        pending={reschedule.isPending}
        onConfirm={() => void confirmDrop()}
        confirmLabel="Mover cita"
        title="¿Mover la cita?"
        description={
          drop && (
            <>
              <p>
                Cita de <strong className="text-foreground">{drop.cita.patient.nombre_completo}</strong>
              </p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                <dt>Antes:</dt>
                <dd className="text-foreground first-letter:uppercase">
                  {formatDateLong(drop.cita.fecha)} · {drop.cita.hora_inicio}–{drop.cita.hora_fin}
                </dd>
                <dt>Ahora:</dt>
                <dd className="font-medium text-foreground first-letter:uppercase">
                  {formatDateLong(drop.fecha)} · {drop.hora}–{addMinutesToTime(drop.hora, drop.cita.duracion_minutos)}
                </dd>
              </dl>
              <p>Si cancela, la cita vuelve a su lugar.</p>
            </>
          )
        }
      />
    </>
  )
}
