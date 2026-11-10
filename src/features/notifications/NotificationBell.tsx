import { useQueryClient } from '@tanstack/react-query'
import { BabyIcon, BellIcon, CalendarDaysIcon, CheckCheckIcon, CheckIcon, MailOpenIcon, RotateCwIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { appointmentKeys, useToReschedule } from '@/features/appointments/api'
import { agendaDelDia } from '@/features/appointments/navigation'
import { PorReprogramarBadge } from '@/features/appointments/status'
import { scheduleKeys } from '@/features/schedule/api'
import { formatDate, formatDateTime } from '@/lib/dates'
import { cn } from '@/lib/utils'
import type { CitaPorReprogramar } from '@/types/appointment'
import type { AppNotification } from '@/types/notification'
import type { Rol } from '@/types/user'
import { useMarkAllAsRead, useMarkAsRead, useNotifications, useUnreadCount } from './api'
import { autorNotificacion, enlaceEmbarazo } from './notification-links'

type Vista = 'todas' | 'no_leidas' | 'reprogramar'

/** Campana de la barra superior: insignia de no leídas y panel con las notificaciones y las citas por reprogramar. */
export function NotificationBell() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [abierto, setAbierto] = useState(false)
  const [vista, setVista] = useState<Vista>('todas')
  const count = useUnreadCount()
  const noLeidas = count.data ?? 0
  const veCitas = can.viewBlockAppointments(user?.rol)
  const pendientes = useToReschedule(veCitas)

  // Llegó una notificación nueva: el horario, la agenda y las citas por reprogramar cambiaron en otro equipo.
  const anterior = useRef(noLeidas)
  useEffect(() => {
    if (noLeidas > anterior.current) {
      void queryClient.invalidateQueries({ queryKey: appointmentKeys.all })
      void queryClient.invalidateQueries({ queryKey: scheduleKeys.all })
      void queryClient.invalidateQueries({ queryKey: ['notifications', 'list'] })
    }
    anterior.current = noLeidas
  }, [noLeidas, queryClient])

  if (!user) return null
  const insignia = noLeidas > 9 ? '9+' : String(noLeidas)
  const totalPendientes = pendientes.data?.length ?? 0

  return (
    <Popover open={abierto} onOpenChange={setAbierto}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative size-10 shrink-0 rounded-full"
              aria-label={noLeidas > 0 ? `Notificaciones: ${noLeidas} sin leer` : 'Notificaciones'}
            >
              <BellIcon className="size-5" />
              {noLeidas > 0 && (
                <span
                  aria-hidden
                  className="absolute top-0.5 right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-destructive px-1 text-[0.65rem] leading-none font-semibold text-destructive-foreground tabular-nums ring-2 ring-card"
                >
                  {insignia}
                </span>
              )}
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Notificaciones</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" className="w-[calc(100vw-1.5rem)] gap-0 p-0 sm:w-96">
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <p className="font-semibold">Notificaciones</p>
          <MarcarTodas disabled={noLeidas === 0} />
        </div>
        <div className="border-b border-border px-4 py-2">
          <Tabs value={vista} onValueChange={(v) => setVista(v as Vista)}>
            <TabsList className="w-full">
              <TabsTrigger value="todas">Todas</TabsTrigger>
              <TabsTrigger value="no_leidas">No leídas{noLeidas > 0 && ` (${insignia})`}</TabsTrigger>
              {veCitas && (
                <TabsTrigger value="reprogramar">
                  Por reprogramar{totalPendientes > 0 && ` (${totalPendientes})`}
                </TabsTrigger>
              )}
            </TabsList>
          </Tabs>
        </div>
        <div className="max-h-[min(65vh,30rem)] overflow-y-auto overscroll-contain">
          {vista === 'reprogramar' && veCitas ? (
            <PorReprogramar query={pendientes} rol={user.rol} onNavigate={() => setAbierto(false)} />
          ) : (
            <ListaNotificaciones
              soloNoLeidas={vista === 'no_leidas'}
              enabled={abierto}
              rol={user.rol}
              pendientes={pendientes.data}
              onNavigate={() => setAbierto(false)}
            />
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

function MarcarTodas({ disabled }: { disabled: boolean }) {
  const markAll = useMarkAllAsRead()
  return (
    <Button variant="ghost" size="sm" disabled={disabled || markAll.isPending} onClick={() => markAll.mutate()}>
      <CheckCheckIcon />
      Marcar todas como leídas
    </Button>
  )
}

interface ListaProps {
  soloNoLeidas: boolean
  enabled: boolean
  rol: Rol
  /** Citas que siguen por reprogramar (médico y secretaria); `undefined` mientras cargan o para el admin. */
  pendientes: CitaPorReprogramar[] | undefined
  onNavigate: () => void
}

function ListaNotificaciones({ soloNoLeidas, enabled, rol, pendientes, onNavigate }: ListaProps) {
  const query = useNotifications(soloNoLeidas, enabled)
  const markAsRead = useMarkAsRead()

  if (query.isError && !query.data) {
    return <ErrorPanel message="No se pudieron cargar las notificaciones." onRetry={() => void query.refetch()} />
  }
  if (!query.data) return <CargandoPanel />

  const notificaciones = query.data.pages.flatMap((page) => page.data)
  if (notificaciones.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-sm text-muted-foreground">
        {soloNoLeidas ? 'No tiene notificaciones sin leer.' : 'No tiene notificaciones.'}
      </p>
    )
  }

  const idsPendientes = pendientes && new Set(pendientes.map((c) => c.id))
  const leer = (n: AppNotification) => {
    if (!n.leida) markAsRead.mutate(n.id)
  }

  return (
    <>
      <ul className="divide-y divide-border">
        {notificaciones.map((n) => (
          <NotificacionItem
            key={n.id}
            notificacion={n}
            rol={rol}
            idsPendientes={idsPendientes}
            onRead={() => leer(n)}
            onNavigate={() => {
              leer(n)
              onNavigate()
            }}
          />
        ))}
      </ul>
      {query.hasNextPage && (
        <div className="border-t border-border p-2 text-center">
          <Button variant="ghost" size="sm" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
            Ver más
          </Button>
        </div>
      )}
    </>
  )
}

interface ItemProps {
  notificacion: AppNotification
  rol: Rol
  idsPendientes: Set<number> | undefined
  onRead: () => void
  onNavigate: () => void
}

/** Clic en la notificación = marcarla como leída. Los botones de dentro también la marcan. */
function NotificacionItem({ notificacion: n, rol, idsPendientes, onRead, onNavigate }: ItemProps) {
  const navigate = useNavigate()
  const reprograma = can.manageAppointments(rol)
  const veAgenda = can.viewBlockAppointments(rol)
  const embarazo = enlaceEmbarazo(n)

  return (
    <li className={cn('flex gap-3 px-4 py-3', !n.leida && 'bg-accent/50')} onClick={onRead}>
      <span className="mt-1 flex size-4 shrink-0 items-center justify-center" aria-hidden>
        {n.leida ? (
          <MailOpenIcon className="size-4 text-muted-foreground" />
        ) : (
          <span className="size-2.5 rounded-full bg-primary" />
        )}
      </span>
      <div className={cn('min-w-0 flex-1 space-y-1.5', n.leida && 'text-muted-foreground')}>
        <div className="flex items-start justify-between gap-2">
          <p className={cn('text-sm', n.leida ? 'font-medium' : 'font-semibold text-foreground')}>
            {n.tipo === 'embarazo_sin_cierre' && (
              <BabyIcon className="mr-1.5 inline size-4 -translate-y-px align-middle text-muted-foreground" aria-hidden />
            )}
            {n.titulo}
            <span className="sr-only">{n.leida ? ' (leída)' : ' (no leída)'}</span>
          </p>
          {!n.leida && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="-mt-0.5 shrink-0 text-muted-foreground hover:text-primary"
                  aria-label="Marcar como leída"
                  onClick={(e) => {
                    e.stopPropagation()
                    onRead()
                  }}
                >
                  <CheckIcon />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Marcar como leída</TooltipContent>
            </Tooltip>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {autorNotificacion(n)} · {formatDateTime(n.created_at)}
        </p>
        <p className="text-sm">{n.mensaje}</p>

        {n.citas.length > 0 && (
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {n.citas.map((cita) => {
              const pendiente = idsPendientes?.has(cita.id)
              return (
                <li key={cita.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <div className="min-w-0 text-sm">
                    {cita.paciente && <p className="font-medium break-words text-foreground">{cita.paciente}</p>}
                    <p className="text-muted-foreground tabular-nums">
                      {formatDate(cita.fecha)} · {cita.hora}
                      {cita.hora_fin ? `–${cita.hora_fin}` : ''}
                    </p>
                  </div>
                  {reprograma && pendiente ? (
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        to={`/appointments/${cita.id}/edit`}
                        state={{ from: agendaDelDia(cita.fecha) }}
                        onClick={(e) => {
                          e.stopPropagation()
                          onNavigate()
                        }}
                      >
                        Reprogramar
                      </Link>
                    </Button>
                  ) : (
                    idsPendientes &&
                    !pendiente && <span className="text-xs text-muted-foreground">Ya no está pendiente</span>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        <div className="pt-0.5">
          {embarazo ? (
            <Button variant="link" size="sm" className="h-auto px-0" asChild>
              <Link
                to={embarazo}
                onClick={(e) => {
                  e.stopPropagation()
                  onNavigate()
                }}
              >
                <BabyIcon />
                Ver embarazos de la paciente
              </Link>
            </Button>
          ) : veAgenda ? (
            <Button
              variant="link"
              size="sm"
              className="h-auto px-0"
              onClick={(e) => {
                e.stopPropagation()
                onNavigate()
                navigate(agendaDelDia(n.fecha), { state: { irA: Date.now() } })
              }}
            >
              <CalendarDaysIcon />
              Ver en la agenda ({formatDate(n.fecha)})
            </Button>
          ) : (
            <Button variant="link" size="sm" className="h-auto px-0" asChild>
              <Link
                to={n.tipo.startsWith('turno') ? '/schedule/hours' : '/schedule/blocks'}
                onClick={(e) => {
                  e.stopPropagation()
                  onNavigate()
                }}
              >
                {n.tipo.startsWith('turno') ? 'Ver horario de atención' : 'Ver días no laborables'}
              </Link>
            </Button>
          )}
        </div>
      </div>
    </li>
  )
}

interface PorReprogramarProps {
  query: ReturnType<typeof useToReschedule>
  rol: Rol
  onNavigate: () => void
}

/** Lista completa de citas por reprogramar: salen solas al reprogramarlas o cancelarlas. */
function PorReprogramar({ query, rol, onNavigate }: PorReprogramarProps) {
  const navigate = useNavigate()
  if (query.isError && !query.data) {
    return <ErrorPanel message="No se pudieron revisar las citas." onRetry={() => void query.refetch()} />
  }
  if (!query.data) return <CargandoPanel />
  if (query.data.length === 0) {
    return <p className="px-4 py-8 text-center text-sm text-muted-foreground">No hay citas por reprogramar.</p>
  }

  const reprograma = can.manageAppointments(rol)

  return (
    <ul className="divide-y divide-border">
      {query.data.map((cita) => (
        <li key={cita.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="min-w-0 text-sm">
            <p className="font-medium break-words">{cita.patient.nombre_completo}</p>
            <p className="text-muted-foreground tabular-nums">
              {formatDate(cita.fecha)} · {cita.hora_inicio}–{cita.hora_fin}
              {reprograma && cita.patient.telefono && ` · ${cita.patient.telefono}`}
            </p>
            <p className="mt-1">
              <PorReprogramarBadge motivo={cita.motivo_reprogramar} />
            </p>
          </div>
          {reprograma ? (
            <Button variant="outline" size="sm" asChild>
              <Link to={`/appointments/${cita.id}/edit`} state={{ from: agendaDelDia(cita.fecha) }} onClick={onNavigate}>
                Reprogramar
              </Link>
            </Button>
          ) : (
            <Button
              variant="link"
              size="sm"
              className="h-auto px-0"
              onClick={() => {
                onNavigate()
                navigate(agendaDelDia(cita.fecha), { state: { irA: Date.now() } })
              }}
            >
              Ver en la agenda
            </Button>
          )}
        </li>
      ))}
    </ul>
  )
}

function CargandoPanel() {
  return (
    <div className="space-y-3 p-4" aria-label="Cargando">
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
    </div>
  )
}

function ErrorPanel({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-2 px-4 py-8 text-center">
      <p className="text-sm font-medium text-destructive">{message}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RotateCwIcon />
        Reintentar
      </Button>
    </div>
  )
}
