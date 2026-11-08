import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { TableActionButton } from '@/components/data-table/TableActionButton'
import { ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { BusinessHour } from '@/types/appointment'
import { AffectedAppointmentsDialog } from './AffectedAppointmentsDialog'
import { useBusinessHours, useDeleteBusinessHour, useScheduleSettings } from './api'
import { BusinessHourSheet } from './BusinessHourSheet'
import { type AffectedCita, AVISO_TURNO, DIAS_SEMANA, MAX_TURNOS_POR_DIA } from './schedule-utils'

/** `/schedule/hours`: turnos por día. Admin y médico gestionan; la secretaria solo ve. */
export function HoursPage() {
  const { user } = useAuth()
  const query = useBusinessHours()
  const gestiona = can.manageSchedule(user?.rol)
  const maxTurnos = useScheduleSettings().data?.max_turnos_por_dia ?? MAX_TURNOS_POR_DIA
  const [sheet, setSheet] = useState<{ hour?: BusinessHour; day?: number } | null>(null)
  const [aviso, setAviso] = useState<{ title: string; citas: AffectedCita[] } | null>(null)
  const avisar = (title: string, citas: AffectedCita[]) => {
    if (citas.length > 0) setAviso({ title, citas })
  }

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader title="Horario de atención" description="Turnos de atención de cada día de la semana." />
      <Card>
        <CardContent>
          {query.data ? (
            <ul aria-label="Horario semanal" className="divide-y divide-border">
              {DIAS_SEMANA.map(({ value, label }) => {
                const turnos = query.data
                  .filter((h) => h.dia_semana === value)
                  .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio))
                return (
                  <li
                    key={value}
                    data-dia={value}
                    className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <span className="font-medium sm:w-28 sm:shrink-0">{label}</span>
                    <div className="min-w-0 flex-1 space-y-1">
                      {turnos.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No se atiende</p>
                      ) : (
                        turnos.map((h) => (
                          <div key={h.id} className="flex items-center gap-2">
                            <span className="tabular-nums">
                              {h.hora_inicio}–{h.hora_fin}
                            </span>
                            {gestiona && (
                              <span className="flex items-center">
                                <TableActionButton label="Editar" icon={PencilIcon} onClick={() => setSheet({ hour: h })} />
                                <DeleteHourButton hour={h} dia={label} onDeleted={(citas) => avisar('Turno eliminado', citas)} />
                              </span>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                    {gestiona && turnos.length < maxTurnos && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="self-start sm:self-center"
                        onClick={() => setSheet({ day: value })}
                      >
                        <PlusIcon />
                        Agregar turno
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          ) : query.isError ? (
            <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
          ) : (
            <div className="space-y-3">
              {DIAS_SEMANA.map(({ value }) => (
                <Skeleton key={value} className="h-8 w-full" />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      <BusinessHourSheet
        open={sheet !== null}
        hour={sheet?.hour}
        defaultDay={sheet?.day}
        onClose={() => setSheet(null)}
        onSaved={(citas) => avisar('Turno actualizado', citas)}
      />
      <AffectedAppointmentsDialog
        citas={aviso?.citas ?? null}
        title={aviso?.title ?? ''}
        causa="horario"
        onClose={() => setAviso(null)}
      />
    </div>
  )
}

interface DeleteHourButtonProps {
  hour: BusinessHour
  dia: string
  onDeleted: (citas: AffectedCita[]) => void
}

function DeleteHourButton({ hour, dia, onDeleted }: DeleteHourButtonProps) {
  const [open, setOpen] = useState(false)
  const remove = useDeleteBusinessHour()

  const confirm = async () => {
    try {
      const citas = await remove.mutateAsync(hour.id)
      if (citas.length === 0) toast.success('Turno eliminado.')
      setOpen(false)
      onDeleted(citas)
    } catch {
      // El toast global ya informa el error; el turno sigue en la lista.
      setOpen(false)
    }
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      tone="destructive"
      pending={remove.isPending}
      onConfirm={() => void confirm()}
      confirmLabel="Eliminar"
      title="¿Eliminar este turno?"
      description={
        <>
          <span className="block rounded-lg border border-border bg-muted/50 px-3 py-2 font-medium text-foreground tabular-nums">
            {dia}, {hour.hora_inicio}–{hour.hora_fin}
          </span>
          <span className="block">{AVISO_TURNO}</span>
        </>
      }
      trigger={<TableActionButton label="Eliminar" icon={Trash2Icon} tone="destructive" />}
    />
  )
}
