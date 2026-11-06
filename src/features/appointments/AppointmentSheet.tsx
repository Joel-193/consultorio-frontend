import {
  CalendarClockIcon,
  CalendarXIcon,
  CircleCheckIcon,
  ClipboardPlusIcon,
  ClockIcon,
  FileTextIcon,
  IdCardIcon,
  PhoneIcon,
  UserIcon,
  UserXIcon,
  type LucideIcon,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { addMinutesToTime } from './agenda-utils'
import { formatDateLong, formatDateTime, todayApi } from '@/lib/dates'
import type { Appointment, StatusInput } from '@/types/appointment'
import { useAppointment, useChangeAppointmentStatus } from './api'
import { AppointmentStatusBadge, DeletedPatientBadge } from './status'

type NuevoEstado = StatusInput['estado']

const ACCIONES: Record<NuevoEstado, { label: string; title: string; icon: LucideIcon; done: string }> = {
  atendida: { label: 'Atendida', title: '¿Marcar la cita como atendida?', icon: CircleCheckIcon, done: 'Cita marcada como atendida.' },
  no_asistio: { label: 'No asistió', title: '¿Marcar que el paciente no asistió?', icon: UserXIcon, done: 'Cita marcada como «no asistió».' },
  cancelada: { label: 'Cancelar cita', title: '¿Cancelar la cita?', icon: CalendarXIcon, done: 'Cita cancelada.' },
}

interface AppointmentSheetProps {
  /** Cita que se abrió (del calendario o del listado); null = cerrado. */
  appointment: Appointment | null
  onClose: () => void
  /** Duración de la cita en minutos (para mostrar la hora de fin). */
  duration?: number
  /** URL a la que vuelven la reprogramación, la consulta y la ficha. */
  from: string
}

/** Panel lateral con el detalle de una cita y sus acciones según el rol y el estado. */
export function AppointmentSheet({ appointment, onClose, duration, from }: AppointmentSheetProps) {
  return (
    <Sheet open={appointment !== null} onOpenChange={(open) => !open && onClose()}>
      {/* Sin foco automático en el primer botón (sería «Cancelar cita»). */}
      <SheetContent
        className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {appointment && <SheetBody key={appointment.id} initial={appointment} duration={duration} from={from} />}
      </SheetContent>
    </Sheet>
  )
}

function SheetBody({ initial, duration, from }: { initial: Appointment; duration?: number; from: string }) {
  const { user } = useAuth()
  const query = useAppointment(initial.id)
  const cita = query.data ?? initial
  const changeStatus = useChangeAppointmentStatus()

  const [pending, setPending] = useState<NuevoEstado | null>(null)
  const [observaciones, setObservaciones] = useState('')
  const [error, setError] = useState<string>()

  const p = cita.patient
  const programada = cita.estado === 'programada'
  const yaLlego = cita.fecha <= todayApi()
  const medico = can.viewClinical(user?.rol)
  const canReschedule = can.manageAppointments(user?.rol) && programada
  const canChange = can.changeAppointmentStatus(user?.rol) && programada
  // El médico marca la cita como atendida registrando la consulta (sin "Atendida" suelto).
  const estados: NuevoEstado[] = yaLlego
    ? medico
      ? ['no_asistio', 'cancelada']
      : ['atendida', 'no_asistio', 'cancelada']
    : ['cancelada']
  const consultaId = medico ? cita.consultation_id : null
  const canRegister =
    medico && !consultaId && can.editClinical(user?.rol, p) && yaLlego && (programada || cita.estado === 'atendida')

  const open = (estado: NuevoEstado) => {
    setObservaciones(cita.observaciones ?? '')
    setError(undefined)
    setPending(estado)
  }

  const confirm = async () => {
    if (!pending) return
    try {
      await changeStatus.mutateAsync({
        id: cita.id,
        input: { estado: pending, observaciones: observaciones.trim() || null },
      })
      toast.success(ACCIONES[pending].done)
      setPending(null)
    } catch (e) {
      if (e instanceof ApiError && e.isValidation) {
        setError(e.fieldError('estado') ?? e.fieldError('observaciones') ?? e.message)
      } else {
        setPending(null)
      }
    }
  }

  return (
    <>
      <SheetHeader>
        <div className="flex gap-1.5">
          <AppointmentStatusBadge estado={cita.estado} />
          {p.deleted_at && <DeletedPatientBadge />}
        </div>
        <SheetTitle className="text-lg">
          {p.apellidos} {p.nombres}
        </SheetTitle>
        <SheetDescription className="first-letter:uppercase">
          {formatDateLong(cita.fecha)} · {cita.hora}
          {duration ? ` – ${addMinutesToTime(cita.hora, duration)}` : ''}
        </SheetDescription>
      </SheetHeader>

      <div className="space-y-4 px-4 text-sm">
        <dl className="space-y-2">
          <Row icon={IdCardIcon} label="Cédula / historia">
            {p.cedula} · {p.numero_historia}
          </Row>
          <Row icon={PhoneIcon} label="Teléfono">
            {p.telefono ?? '—'}
          </Row>
          <Row icon={ClockIcon} label="Registrada">
            {formatDateTime(cita.created_at)}
            {cita.registrado_por ? ` por ${cita.registrado_por.nombre}` : ''}
          </Row>
        </dl>
        <Separator />
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground uppercase">Motivo</p>
          <p className="whitespace-pre-line">{cita.motivo || '—'}</p>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground uppercase">Observaciones</p>
          <p className="whitespace-pre-line">{cita.observaciones || '—'}</p>
        </div>
        {canChange && !yaLlego && (
          <p className="rounded-md bg-muted p-2 text-xs text-muted-foreground">
            {medico
              ? 'Podrá registrar la consulta o marcar «no asistió» desde el día de la cita.'
              : 'Podrá marcarla como atendida o «no asistió» desde el día de la cita.'}
          </p>
        )}
      </div>

      <SheetFooter className="gap-2">
        {consultaId && (
          <Button asChild>
            <Link to={`/consultations/${consultaId}`} state={{ from }}>
              <FileTextIcon />
              Ver consulta
            </Link>
          </Button>
        )}
        {canRegister && (
          <Button asChild>
            <Link to={`/patients/${p.id}/consultations/new?cita=${cita.id}`} state={{ from }}>
              <ClipboardPlusIcon />
              Registrar consulta
            </Link>
          </Button>
        )}
        {canChange && (
          <div className="grid grid-cols-2 gap-2">
            {estados.map((estado) => {
              const { label, icon: Icon } = ACCIONES[estado]
              return (
                <Button
                  key={estado}
                  variant={estado === 'cancelada' || medico ? 'outline' : 'default'}
                  className={cn(
                    estado === 'cancelada' && 'text-destructive hover:text-destructive',
                    // Con un número impar de botones, "Cancelar cita" ocupa la fila completa.
                    estado === 'cancelada' && estados.length % 2 === 1 && 'col-span-2',
                  )}
                  onClick={() => open(estado)}
                >
                  <Icon />
                  {label}
                </Button>
              )
            })}
          </div>
        )}
        {canReschedule && (
          <Button variant="outline" asChild>
            <Link to={`/appointments/${cita.id}/edit`} state={{ from }}>
              <CalendarClockIcon />
              Reprogramar
            </Link>
          </Button>
        )}
        {/* La ficha de un paciente eliminado solo la ve el médico (secretaria: 404). */}
        {(!p.deleted_at || medico) && (
          <Button variant="ghost" asChild>
            <Link to={`/patients/${p.id}`} state={{ list: from }}>
              <UserIcon />
              Ver ficha del paciente
            </Link>
          </Button>
        )}
      </SheetFooter>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(next) => !next && setPending(null)}
        pending={changeStatus.isPending}
        onConfirm={() => void confirm()}
        tone={pending === 'cancelada' ? 'destructive' : 'default'}
        confirmLabel={pending ? ACCIONES[pending].label : ''}
        cancelLabel="Volver"
        title={pending ? ACCIONES[pending].title : ''}
        description={
          <>
            <p>
              Cita de <strong className="text-foreground">{p.nombre_completo}</strong> del{' '}
              {formatDateLong(cita.fecha)} a las {cita.hora}.
              {pending === 'cancelada' && ' La cita no se borra: queda registrada como cancelada y libera el horario.'}
            </p>
            <Field data-invalid={!!error} className="text-left">
              <FieldLabel htmlFor="observaciones-estado">Observaciones (opcional)</FieldLabel>
              <Textarea
                id="observaciones-estado"
                value={observaciones}
                maxLength={1000}
                onChange={(e) => setObservaciones(e.target.value)}
                aria-invalid={!!error}
              />
              <FieldError>{error}</FieldError>
            </Field>
          </>
        }
      />
    </>
  )
}

function Row({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <dt className="sr-only">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  )
}
