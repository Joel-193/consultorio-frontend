import { PencilIcon, PlusIcon, PowerIcon, PowerOffIcon, StethoscopeIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { TableActionButton } from '@/components/data-table/TableActionButton'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDuration } from '@/lib/dates'
import type { ConsultationType } from '@/types/consultation-type'
import { useConsultationTypes, useSaveConsultationType } from './api'
import { ConsultationTypeSheet } from './ConsultationTypeSheet'

/** `/consultation-types`: catálogo que solo administra el admin. Los tipos no se borran, se desactivan. */
export function ConsultationTypesPage() {
  const query = useConsultationTypes()
  const [sheet, setSheet] = useState<{ type?: ConsultationType } | null>(null)

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader
        title="Tipos de consulta"
        description="Se eligen al agendar una cita. Un tipo desactivado deja de ofrecerse, pero las citas lo conservan."
        actions={
          <Button onClick={() => setSheet({})}>
            <PlusIcon />
            Nuevo tipo
          </Button>
        }
      />
      <Card>
        <CardContent>
          {query.data ? (
            query.data.length === 0 ? (
              <EmptyState icon={StethoscopeIcon} title="No hay tipos de consulta" description="Cree el primero con «Nuevo tipo»." />
            ) : (
              <ul aria-label="Tipos de consulta" className="divide-y divide-border">
                {query.data.map((type) => (
                  <li key={type.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0">
                    <span className={type.activo ? 'font-medium' : 'font-medium text-muted-foreground'}>{type.nombre}</span>
                    {!type.activo && <Badge variant="outline">Inactivo</Badge>}
                    <span className="text-sm text-muted-foreground tabular-nums">
                      {type.duracion_minutos ? formatDuration(type.duracion_minutos) : 'Sin duración sugerida'}
                    </span>
                    <span className="ml-auto flex items-center">
                      <TableActionButton label="Editar" icon={PencilIcon} onClick={() => setSheet({ type })} />
                      <ToggleActiveButton type={type} />
                    </span>
                  </li>
                ))}
              </ul>
            )
          ) : query.isError ? (
            <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
          ) : (
            <div className="space-y-3">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      <ConsultationTypeSheet open={sheet !== null} type={sheet?.type} onClose={() => setSheet(null)} />
    </div>
  )
}

function ToggleActiveButton({ type }: { type: ConsultationType }) {
  const [open, setOpen] = useState(false)
  const save = useSaveConsultationType()
  const desactivar = type.activo

  const confirm = async () => {
    try {
      await save.mutateAsync({ id: type.id, input: { activo: !type.activo } })
      toast.success(desactivar ? 'Tipo de consulta desactivado.' : 'Tipo de consulta activado.')
    } catch {
      // El toast global ya informa el error.
    }
    setOpen(false)
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      tone={desactivar ? 'destructive' : 'default'}
      pending={save.isPending}
      onConfirm={() => void confirm()}
      confirmLabel={desactivar ? 'Desactivar' : 'Activar'}
      title={desactivar ? `¿Desactivar «${type.nombre}»?` : `¿Activar «${type.nombre}»?`}
      description={
        desactivar
          ? 'Ya no se podrá elegir al agendar. Las citas que lo usan lo conservan.'
          : 'Volverá a ofrecerse al agendar una cita.'
      }
      trigger={
        <TableActionButton
          label={desactivar ? 'Desactivar' : 'Activar'}
          icon={desactivar ? PowerOffIcon : PowerIcon}
          tone={desactivar ? 'destructive' : undefined}
        />
      }
    />
  )
}
