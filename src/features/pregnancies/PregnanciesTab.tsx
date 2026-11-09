import { differenceInCalendarDays, parseISO } from 'date-fns'
import { BabyIcon, ChevronDownIcon, FlagIcon, PencilIcon, PlusIcon, TriangleAlertIcon } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiError } from '@/lib/api'
import { formatDate, todayApi } from '@/lib/dates'
import { RIESGO_LABELS, type Pregnancy, type PrenatalControl } from '@/types/pregnancy'
import { usePatientPregnancies, usePregnancyControls, useUpdatePregnancy } from './api'
import { ControlFormSheet } from './ControlFormSheet'
import { ControlsTable } from './ControlsTable'
import { PregnancyFormSheet } from './PregnancyFormSheet'

/** Pasada esta semana, un embarazo en curso probablemente ya terminó y falta finalizarlo. */
const SEMANAS_AVISO = 42

interface PregnanciesTabProps {
  patientId: number
  patientName: string
  /** false = paciente eliminada: solo lectura. */
  canEdit: boolean
  list?: string
}

type Sheet =
  | { kind: 'pregnancy'; pregnancy?: Pregnancy }
  | { kind: 'control'; pregnancyId: number; control: PrenatalControl }
  | null

/** Pestaña «Embarazos» de la ficha (solo médico): embarazo en curso, sus controles y embarazos anteriores. */
export function PregnanciesTab({ patientId, patientName, canEdit, list }: PregnanciesTabProps) {
  const query = usePatientPregnancies(patientId)
  const location = useLocation()
  const linkState = { from: location.pathname + location.search, list }
  const [sheet, setSheet] = useState<Sheet>(null)

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  }
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />

  const all = query.data ?? []
  const ongoing = all.find((p) => p.estado === 'en_curso')
  const previous = all.filter((p) => p !== ongoing)
  const editControl = (pregnancyId: number) => (control: PrenatalControl) =>
    setSheet({ kind: 'control', pregnancyId, control })

  return (
    <div className="space-y-4">
      {ongoing ? (
        <>
          <OngoingSummary
            pregnancy={ongoing}
            patientName={patientName}
            canEdit={canEdit}
            onEdit={() => setSheet({ kind: 'pregnancy', pregnancy: ongoing })}
          />
          <Card>
            <CardHeader>
              <CardTitle>Controles prenatales</CardTitle>
              <CardDescription>Se registran junto con la consulta, en «Nueva consulta».</CardDescription>
            </CardHeader>
            <CardContent>
              <Controls pregnancyId={ongoing.id} canEdit={canEdit} onEdit={editControl(ongoing.id)} linkState={linkState} />
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <EmptyState
            icon={BabyIcon}
            title="Sin embarazo en curso"
            description={canEdit ? 'Registre el embarazo para llevar sus controles prenatales.' : undefined}
            action={
              canEdit && (
                <Button onClick={() => setSheet({ kind: 'pregnancy' })}>
                  <PlusIcon />
                  Registrar embarazo
                </Button>
              )
            }
          />
        </Card>
      )}

      {(previous.length > 0 || (canEdit && ongoing)) && (
        <Card>
          <CardHeader>
            <CardTitle>Embarazos anteriores</CardTitle>
            {canEdit && ongoing && (
              <CardAction>
                <Button variant="outline" size="sm" onClick={() => setSheet({ kind: 'pregnancy' })}>
                  <PlusIcon />
                  Registrar anterior
                </Button>
              </CardAction>
            )}
          </CardHeader>
          <CardContent>
            {previous.length === 0 ? (
              <p className="text-sm text-muted-foreground">No hay embarazos anteriores registrados.</p>
            ) : (
              <ul className="divide-y divide-border">
                {previous.map((p) => (
                  <PreviousPregnancy
                    key={p.id}
                    pregnancy={p}
                    canEdit={canEdit}
                    onEdit={() => setSheet({ kind: 'pregnancy', pregnancy: p })}
                    onEditControl={editControl(p.id)}
                    linkState={linkState}
                  />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      <PregnancyFormSheet
        open={sheet?.kind === 'pregnancy'}
        patientId={patientId}
        patientName={patientName}
        pregnancy={sheet?.kind === 'pregnancy' ? sheet.pregnancy : undefined}
        hasOngoing={!!ongoing}
        onClose={() => setSheet(null)}
      />
      <ControlFormSheet
        open={sheet?.kind === 'control'}
        pregnancyId={sheet?.kind === 'control' ? sheet.pregnancyId : 0}
        control={sheet?.kind === 'control' ? sheet.control : undefined}
        onClose={() => setSheet(null)}
      />
    </div>
  )
}

function RiskBadge({ riesgo }: { riesgo: Pregnancy['riesgo'] }) {
  return <Badge variant={riesgo === 'alto' ? 'destructive' : 'secondary'}>Riesgo {RIESGO_LABELS[riesgo].toLowerCase()}</Badge>
}

function OngoingSummary({
  pregnancy: p,
  patientName,
  canEdit,
  onEdit,
}: {
  pregnancy: Pregnancy
  patientName: string
  canEdit: boolean
  onEdit: () => void
}) {
  const update = useUpdatePregnancy(p.id)
  const [confirming, setConfirming] = useState(false)
  const dias = differenceInCalendarDays(parseISO(p.fpp), parseISO(todayApi()))
  const semanas = p.semanas_actuales ?? 0

  const finalizar = async () => {
    try {
      await update.mutateAsync({ estado: 'finalizado' })
      toast.success('Embarazo finalizado.')
    } catch (error) {
      // Los 422 no pasan por el toast global; sin conexión, 403 y 5xx ya se avisan allí.
      if (error instanceof ApiError && error.isValidation) {
        toast.error(error.fieldError('estado') ?? error.fieldError('fum') ?? error.message)
      }
    } finally {
      setConfirming(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          Embarazo en curso
          <RiskBadge riesgo={p.riesgo} />
        </CardTitle>
        {canEdit && (
          <CardAction className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onEdit}>
              <PencilIcon />
              Corregir
            </Button>
            <Button variant="outline" size="sm" onClick={() => setConfirming(true)}>
              <FlagIcon />
              Finalizar
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
          <p className="tabular-nums">
            <span className="text-4xl font-semibold tracking-tight">{semanas}</span>
            <span className="ml-1.5 text-muted-foreground">{semanas === 1 ? 'semana' : 'semanas'}</span>
          </p>
          <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm tabular-nums">
            <div>
              <dt className="text-muted-foreground">FPP</dt>
              <dd className="font-medium">
                {formatDate(p.fpp)}
                <span className="font-normal text-muted-foreground">
                  {dias > 0 ? ` · faltan ${dias} días` : dias === 0 ? ' · hoy' : ` · hace ${-dias} días`}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">FUM</dt>
              <dd className="font-medium">{formatDate(p.fum)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Controles</dt>
              <dd className="font-medium">{p.controles_count ?? 0}</dd>
            </div>
          </dl>
        </div>
        {p.observaciones && <p className="text-sm whitespace-pre-line">{p.observaciones}</p>}
        {semanas > SEMANAS_AVISO && (
          <Alert>
            <TriangleAlertIcon />
            <AlertTitle>¿El embarazo ya terminó?</AlertTitle>
            <AlertDescription>
              Lleva más de {SEMANAS_AVISO} semanas. Si ya terminó, finalícelo: después de la semana 45 no se pueden
              registrar controles.
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        pending={update.isPending}
        title="¿Finalizar el embarazo?"
        description={`Embarazo de ${patientName} (FPP ${formatDate(p.fpp)}). Pasará a «Embarazos anteriores»; se puede reabrir con «Corregir».`}
        confirmLabel="Finalizar embarazo"
        onConfirm={() => void finalizar()}
      />
    </Card>
  )
}

function Controls({
  pregnancyId,
  canEdit,
  onEdit,
  linkState,
}: {
  pregnancyId: number
  canEdit: boolean
  onEdit: (c: PrenatalControl) => void
  linkState: unknown
}) {
  const query = usePregnancyControls(pregnancyId)
  if (query.isLoading) return <Skeleton className="h-32 w-full" />
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
  if (!query.data?.length) return <p className="text-sm text-muted-foreground">Aún no hay controles registrados.</p>
  return <ControlsTable controls={query.data} canEdit={canEdit} onEdit={onEdit} linkState={linkState} />
}

function PreviousPregnancy({
  pregnancy: p,
  canEdit,
  onEdit,
  onEditControl,
  linkState,
}: {
  pregnancy: Pregnancy
  canEdit: boolean
  onEdit: () => void
  onEditControl: (c: PrenatalControl) => void
  linkState: unknown
}) {
  const [open, setOpen] = useState(false)
  const count = p.controles_count ?? 0
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md text-left text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <ChevronDownIcon className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
          <span className="min-w-0 tabular-nums">
            <span className="font-medium">FPP {formatDate(p.fpp)}</span>
            <span className="text-muted-foreground">
              {' '}· FUM {formatDate(p.fum)} · {count} {count === 1 ? 'control' : 'controles'}
            </span>
          </span>
          <RiskBadge riesgo={p.riesgo} />
        </button>
        {canEdit && (
          <Button variant="ghost" size="sm" onClick={onEdit}>
            <PencilIcon />
            Corregir
          </Button>
        )}
      </div>
      {open && (
        <div className="mt-3 space-y-3 pl-6">
          {p.observaciones && <p className="text-sm whitespace-pre-line text-muted-foreground">{p.observaciones}</p>}
          <Controls pregnancyId={p.id} canEdit={canEdit} onEdit={onEditControl} linkState={linkState} />
        </div>
      )}
    </li>
  )
}
