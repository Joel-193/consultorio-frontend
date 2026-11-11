import {
  CalendarClockIcon,
  ClipboardPlusIcon,
  ClockIcon,
  FileTextIcon,
  IdCardIcon,
  PhoneIcon,
  ReceiptIcon,
  UserIcon,
  type LucideIcon,
  StethoscopeIcon,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { formatDateLong, formatDateTime, formatDuration, todayApi } from '@/lib/dates'
import { avisarNoExiste, isNotFound } from '@/lib/not-found'
import type { Appointment } from '@/types/appointment'
import { useAppointment, useRefreshAppointments, useToReschedule } from './api'
import { AppointmentStatusDialog } from './AppointmentStatusDialog'
import { AppointmentStatusBadge, DeletedPatientBadge, PorReprogramarBadge } from './status'
import { ACCIONES, type NuevoEstado } from './status-actions'

interface AppointmentSheetProps {
  /** Cita que se abrió (del calendario o del listado); null = cerrado. */
  appointment: Appointment | null
  onClose: () => void
  /** URL a la que vuelven la reprogramación, la consulta y la ficha. */
  from: string
}

/** Panel lateral con el detalle de una cita y sus acciones según el rol y el estado. */
export function AppointmentSheet({ appointment, onClose, from }: AppointmentSheetProps) {
  return (
    <Sheet open={appointment !== null} onOpenChange={(open) => !open && onClose()}>
      {/* Sin foco automático en el primer botón (sería «Cancelar cita»). */}
      <SheetContent
        className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {appointment && (
          <SheetBody key={appointment.id} initial={appointment} from={from} onClose={onClose} />
        )}
      </SheetContent>
    </Sheet>
  )
}

interface SheetBodyProps {
  initial: Appointment
  from: string
  onClose: () => void
}

function SheetBody({ initial, from, onClose }: SheetBodyProps) {
  const { user } = useAuth()
  const query = useAppointment(initial.id)
  const refresh = useRefreshAppointments()
  const noExiste = isNotFound(query.error)

  useEffect(() => {
    if (!noExiste) return
    avisarNoExiste()
    void refresh()
    onClose()
  }, [noExiste, refresh, onClose])

  const cita = query.data ?? initial
  const porReprogramar = useToReschedule().data?.find((c) => c.id === cita.id)
  const [pending, setPending] = useState<NuevoEstado | null>(null)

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

  return (
    <>
      <SheetHeader>
        <div className="flex flex-wrap items-center gap-1.5">
          <AppointmentStatusBadge estado={cita.estado} />
          {p.deleted_at && <DeletedPatientBadge />}
          {porReprogramar && cita.estado === 'programada' && <PorReprogramarBadge motivo={porReprogramar.motivo_reprogramar} />}
        </div>
        <SheetTitle className="text-lg">
          {p.apellidos} {p.nombres}
        </SheetTitle>
        <SheetDescription className="first-letter:uppercase">
          {formatDateLong(cita.fecha)} · {cita.hora_inicio}–{cita.hora_fin} ({formatDuration(cita.duracion_minutos)})
        </SheetDescription>
      </SheetHeader>

      <div className="space-y-4 px-4 text-sm">
        <dl className="space-y-2">
          <Row icon={StethoscopeIcon} label="Tipo de consulta">
            {cita.consultation_type?.nombre ?? 'Sin tipo'}
          </Row>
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
                  onClick={() => setPending(estado)}
                >
                  <Icon />
                  {label}
                </Button>
              )
            })}
          </div>
        )}
        {/* Cobrar una cita atendida: abre «Registrar pago» con el paciente y la cita (vincula la consulta). */}
        {can.managePayments(user?.rol) && cita.estado === 'atendida' && !p.deleted_at && (
          <Button asChild>
            <Link to="/payments" state={{ cobrar: { patientId: p.id, appointmentId: cita.id } }}>
              <ReceiptIcon />
              Registrar pago
            </Link>
          </Button>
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

      <AppointmentStatusDialog appointment={cita} estado={pending} onClose={() => setPending(null)} onNotFound={onClose} />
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
