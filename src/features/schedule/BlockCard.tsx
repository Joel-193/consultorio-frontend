import { PencilIcon, TimerOffIcon, Trash2Icon } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { TableActionButton } from '@/components/data-table/TableActionButton'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { ScheduleBlock } from '@/types/appointment'
import { useDeleteScheduleBlock, useEndBlockNow } from './api'
import { PendingAppointments } from './PendingAppointments'
import { blockDates, blockHours, ESTADO_BLOQUEO_LABELS } from './schedule-utils'

interface BlockCardProps {
  block: ScheduleBlock
  /** El usuario puede cambiar este bloqueo (admin: cierres; médico: sus ausencias). La API igual valida. */
  canManage: boolean
  /** Muestra las citas por reprogramar (médico y secretaria). */
  showPending: boolean
  /** Texto principal; por defecto, el motivo. */
  title?: string
  /** Muestra quién lo registró (supervisión del admin). */
  showAuthor?: boolean
  onEdit?: (block: ScheduleBlock) => void
  /** Alto mínimo (para que el panel muestre un número fijo de tarjetas). */
  style?: CSSProperties
}

/**
 * Tarjeta de un bloqueo. Reglas de tiempo (también en la API): próximo → editar y eliminar; en curso → editar el fin
 * y «Terminar ahora»; terminado → solo lectura, como historial.
 */
export function BlockCard({ block, canManage, showPending, title, showAuthor, onEdit, style }: BlockCardProps) {
  const esAusencia = block.tipo === 'ausencia_medico'
  const gestiona = canManage && block.estado !== 'pasado'
  return (
    <li
      style={style}
      className={cn(
        'space-y-2 rounded-lg border border-border border-l-4 bg-card p-3',
        esAusencia ? 'border-l-ausencia' : 'border-l-bloqueo',
        block.estado === 'pasado' && 'opacity-75',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="flex flex-wrap items-center gap-1.5 font-medium break-words">
            {title ?? block.motivo}
            {block.estado !== 'proximo' && (
              <Badge variant={block.estado === 'en_curso' ? 'default' : 'outline'}>{ESTADO_BLOQUEO_LABELS[block.estado]}</Badge>
            )}
          </p>
          <p className="text-sm text-muted-foreground tabular-nums">
            {blockDates(block)} · {blockHours(block)}
          </p>
          {showAuthor && block.registrado_por && (
            <p className="text-xs text-muted-foreground">Registrado por {block.registrado_por.nombre}</p>
          )}
        </div>
        {gestiona && (
          <span className="flex shrink-0 items-center">
            <TableActionButton label="Editar" icon={PencilIcon} onClick={() => onEdit?.(block)} />
            {block.estado === 'en_curso' ? <EndNowButton block={block} /> : <DeleteBlockButton block={block} />}
          </span>
        )}
      </div>
      {showPending && block.estado !== 'pasado' && <PendingAppointments block={block} />}
    </li>
  )
}

function BlockSummary({ block }: { block: ScheduleBlock }) {
  return (
    <span className="block rounded-lg border border-border bg-muted/50 px-3 py-2 text-foreground">
      <span className="block font-medium break-words">{block.motivo}</span>
      <span className="block text-sm text-muted-foreground tabular-nums">
        {blockDates(block)} · {blockHours(block)}
      </span>
    </span>
  )
}

function DeleteBlockButton({ block }: { block: ScheduleBlock }) {
  const [open, setOpen] = useState(false)
  const remove = useDeleteScheduleBlock()

  const confirm = async () => {
    try {
      await remove.mutateAsync(block.id)
      toast.success('Bloqueo eliminado.')
    } catch {
      // El toast global ya informa el error (p. ej. 409 si ya empezó o terminó); el bloqueo sigue en la lista.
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
      title="¿Eliminar este bloqueo?"
      description={
        <>
          <BlockSummary block={block} />
          <span className="block">Esas horas vuelven a aceptar citas.</span>
        </>
      }
      trigger={<TableActionButton label="Eliminar" icon={Trash2Icon} tone="destructive" />}
    />
  )
}

function EndNowButton({ block }: { block: ScheduleBlock }) {
  const [open, setOpen] = useState(false)
  const end = useEndBlockNow()

  const confirm = async () => {
    try {
      await end.mutateAsync(block.id)
      toast.success('Bloqueo terminado. Las horas siguientes ya están libres en la agenda.')
    } catch {
      // El toast global ya informa el error.
    }
    setOpen(false)
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      pending={end.isPending}
      onConfirm={() => void confirm()}
      confirmLabel="Terminar ahora"
      title="¿Terminar este bloqueo ahora?"
      description={
        <>
          <BlockSummary block={block} />
          <span className="block">
            El bloqueo termina en este momento (redondeado a 15 min) y las horas siguientes vuelven a estar libres.
            {block.tipo === 'ausencia_medico' && ' Se avisará a la secretaria.'}
          </span>
        </>
      }
      trigger={<TableActionButton label="Terminar ahora" icon={TimerOffIcon} />}
    />
  )
}
