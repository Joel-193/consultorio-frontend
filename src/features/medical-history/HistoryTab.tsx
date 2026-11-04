import { ClipboardPlusIcon, PencilIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, formatDateTime } from '@/lib/dates'
import type { MedicalHistory } from '@/types/clinical'
import { useMedicalHistory } from './api'

interface HistoryTabProps {
  patientId: number
  /** false = paciente eliminado: solo lectura. */
  canEdit: boolean
  list?: string
}

/** Pestaña "Historia clínica" de la ficha (solo médico). */
export function HistoryTab({ patientId, canEdit, list }: HistoryTabProps) {
  const query = useMedicalHistory(patientId)
  const location = useLocation()
  const editLink = (
    <Button asChild variant="outline">
      <Link
        to={`/patients/${patientId}/history/edit`}
        state={{ from: location.pathname + location.search, list }}
      >
        <PencilIcon />
        Editar historia
      </Link>
    </Button>
  )

  if (query.isLoading) return <Skeleton className="h-80 w-full rounded-xl" />
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />

  const h = query.data
  if (!h) return null

  if (h.id === null) {
    return (
      <Card>
        <EmptyState
          icon={ClipboardPlusIcon}
          title="Aún no hay historia clínica"
          description={canEdit ? 'Registre los antecedentes de la paciente.' : 'No se registraron antecedentes.'}
          action={
            canEdit && (
              <Button asChild>
                <Link
                  to={`/patients/${patientId}/history/edit`}
                  state={{ from: location.pathname + location.search, list }}
                >
                  <ClipboardPlusIcon />
                  Completar historia
                </Link>
              </Button>
            )
          }
        />
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {canEdit && <div className="flex justify-end">{editLink}</div>}
      <HistoryView history={h} />
      <p className="text-xs text-muted-foreground">Última actualización {formatDateTime(h.updated_at)}</p>
    </div>
  )
}

export function HistoryView({ history: h }: { history: MedicalHistory }) {
  return (
    <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Antecedentes gineco-obstétricos</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Item label="Menarquia">{h.menarquia !== null ? `${h.menarquia} años` : null}</Item>
            <Item label="Ciclos">{h.ciclos}</Item>
            <Item label="Gestas / Partos / Abortos / Cesáreas">
              <span className="tabular-nums">
                G{h.gestas ?? 0} P{h.partos ?? 0} A{h.abortos ?? 0} C{h.cesareas ?? 0}
              </span>
            </Item>
            <Item label="FUM">{h.fum && formatDate(h.fum)}</Item>
            <Item label="Método anticonceptivo">{h.metodo_anticonceptivo}</Item>
            <Item label="Último PAP">{h.ultimo_pap && formatDate(h.ultimo_pap)}</Item>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Alergias y antecedentes</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4">
            <Item label="Alergias">{h.alergias}</Item>
            <Item label="Antecedentes patológicos">{h.antecedentes_patologicos}</Item>
            <Item label="Antecedentes familiares">{h.antecedentes_familiares}</Item>
          </dl>
        </CardContent>
      </Card>
    </div>
  )
}

export function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="text-sm break-words whitespace-pre-line">
        {children || <span className="text-muted-foreground">—</span>}
      </dd>
    </div>
  )
}
