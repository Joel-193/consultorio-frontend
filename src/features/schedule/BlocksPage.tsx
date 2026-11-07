import { CalendarOffIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { TableActionButton } from '@/components/data-table/TableActionButton'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { todayApi } from '@/lib/dates'
import type { ScheduleBlock } from '@/types/appointment'
import { AffectedAppointmentsDialog } from './AffectedAppointmentsDialog'
import { useDeleteScheduleBlock, useScheduleBlocks } from './api'
import { BlockSheet } from './BlockSheet'
import { PendingAppointments } from './PendingAppointments'
import { type AffectedCita, blockDates, blockHours } from './schedule-utils'

/** `/schedule/blocks`: bloqueos vigentes y futuros. Admin y médico gestionan; la secretaria solo ve. */
export function BlocksPage() {
  const { user } = useAuth()
  const query = useScheduleBlocks()
  const gestiona = can.manageSchedule(user?.rol)
  const veCitas = can.viewBlockAppointments(user?.rol)
  const hoy = todayApi()
  const [sheet, setSheet] = useState<{ block?: ScheduleBlock } | null>(null)
  const [afectadas, setAfectadas] = useState<AffectedCita[] | null>(null)

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader
        title="Días no laborables"
        description="Días u horas en que el consultorio no atiende."
        actions={
          gestiona && (
            <Button onClick={() => setSheet({})}>
              <PlusIcon />
              Nuevo día no laborable
            </Button>
          )
        }
      />
      <Card>
        <CardContent>
          {query.data ? (
            query.data.length === 0 ? (
              <EmptyState icon={CalendarOffIcon} title="No hay días no laborables registrados" />
            ) : (
              <ul aria-label="Días no laborables" className="divide-y divide-border">
                {query.data.map((block) => (
                  <li key={block.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-medium break-words">{block.motivo}</p>
                        <p className="text-sm text-muted-foreground tabular-nums">
                          {blockDates(block)} · {blockHours(block)}
                        </p>
                      </div>
                      {gestiona && (
                        <span className="flex shrink-0 items-center">
                          <TableActionButton label="Editar" icon={PencilIcon} onClick={() => setSheet({ block })} />
                          <DeleteBlockButton block={block} />
                        </span>
                      )}
                    </div>
                    {/* Un bloqueo terminado no puede tener citas pendientes: no se consulta. */}
                    {veCitas && block.fecha_fin >= hoy && <PendingAppointments block={block} />}
                  </li>
                ))}
              </ul>
            )
          ) : query.isError ? (
            <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
          ) : (
            <div className="space-y-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          )}
        </CardContent>
      </Card>
      <BlockSheet
        open={sheet !== null}
        block={sheet?.block}
        onClose={() => setSheet(null)}
        onSaved={(citas) => {
          if (citas.length > 0) setAfectadas(citas)
          else toast.success('Día no laborable guardado.')
        }}
      />
      <AffectedAppointmentsDialog
        citas={afectadas}
        title="Día no laborable guardado"
        causa="bloqueo"
        onClose={() => setAfectadas(null)}
      />
    </div>
  )
}

function DeleteBlockButton({ block }: { block: ScheduleBlock }) {
  const [open, setOpen] = useState(false)
  const remove = useDeleteScheduleBlock()

  const confirm = async () => {
    try {
      await remove.mutateAsync(block.id)
      toast.success('Día no laborable eliminado.')
    } catch {
      // El toast global ya informa el error; el bloqueo sigue en la lista.
    }
    setOpen(false)
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      tone="destructive"
      pending={remove.isPending}
      onConfirm={() => void confirm()}
      confirmLabel="Eliminar"
      title="¿Eliminar este día no laborable?"
      description={
        <>
          <span className="block rounded-lg border border-border bg-muted/50 px-3 py-2 text-foreground">
            <span className="block font-medium break-words">{block.motivo}</span>
            <span className="block text-sm text-muted-foreground tabular-nums">
              {blockDates(block)} · {blockHours(block)}
            </span>
          </span>
          <span className="block">Esos días vuelven a aceptar citas.</span>
        </>
      }
      trigger={<TableActionButton label="Eliminar" icon={Trash2Icon} tone="destructive" />}
    />
  )
}
