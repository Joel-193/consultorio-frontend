import { ChevronDownIcon } from 'lucide-react'
import { useSyncExternalStore, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useMedicalHistory } from '@/features/medical-history/api'
import { useOngoingPregnancy } from '@/features/pregnancies/api'
import { formatDate } from '@/lib/dates'
import { usePatientConsultations } from './api'

const WIDE = '(min-width: 1024px)'
const subscribe = (onChange: () => void) => {
  const mql = window.matchMedia(WIDE)
  mql.addEventListener('change', onChange)
  return () => mql.removeEventListener('change', onChange)
}
/** En pantallas anchas (lg) el panel va al costado y siempre abierto; en el resto se puede plegar. */
const useIsWide = () => useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches)

interface ClinicalContextPanelProps {
  patientId: number
  /** Consulta que se está corrigiendo: no se repite en "Últimas consultas". */
  excludeId?: number
}

/** Contexto clínico de solo lectura junto al formulario de consulta: alergias, antecedentes, embarazo en curso y últimas 3 consultas. */
export function ClinicalContextPanel({ patientId, excludeId }: ClinicalContextPanelProps) {
  const wide = useIsWide()
  const content = <PanelContent patientId={patientId} excludeId={excludeId} />

  if (wide) {
    return (
      <Card size="sm" className="sticky top-4">
        <CardHeader>
          <CardTitle>Contexto clínico</CardTitle>
        </CardHeader>
        <CardContent>{content}</CardContent>
      </Card>
    )
  }

  return (
    <details className="group rounded-xl border border-border bg-card text-card-foreground">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
        Contexto clínico
        <ChevronDownIcon className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-border px-4 py-3">{content}</div>
    </details>
  )
}

function PanelContent({ patientId, excludeId }: ClinicalContextPanelProps) {
  const history = useMedicalHistory(patientId)
  const embarazo = useOngoingPregnancy(patientId).data
  // Una de más por si la consulta que se corrige está entre las últimas.
  const consultas = usePatientConsultations(patientId, 1, 4)
  const ultimas = (consultas.data?.data ?? []).filter((c) => c.id !== excludeId).slice(0, 3)
  const h = history.data

  return (
    <div className="space-y-4 text-sm">
      {history.isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : history.isError ? (
        <p className="text-muted-foreground">No se pudo cargar la historia clínica.</p>
      ) : (
        <dl className="space-y-3">
          <Dato label="Alergias">{h?.alergias}</Dato>
          <Dato label="Antecedentes patológicos">{h?.antecedentes_patologicos}</Dato>
          <Dato label="Antecedentes familiares">{h?.antecedentes_familiares}</Dato>
          {h && h.id !== null && (
            <Dato label="G / P / A / C · FUM">
              <span className="tabular-nums">
                G{h.gestas ?? 0} P{h.partos ?? 0} A{h.abortos ?? 0} C{h.cesareas ?? 0}
                {h.fum ? ` · ${formatDate(h.fum)}` : ''}
              </span>
            </Dato>
          )}
          {embarazo && (
            <Dato label="Embarazo en curso">
              <span className="tabular-nums">
                Semana {embarazo.semanas_actuales} · FPP {formatDate(embarazo.fpp)}
              </span>
              {embarazo.riesgo === 'alto' && <span className="font-medium text-destructive"> · Riesgo alto</span>}
            </Dato>
          )}
        </dl>
      )}

      <div className="space-y-2">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Últimas consultas</p>
        {consultas.isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : consultas.isError ? (
          <p className="text-muted-foreground">No se pudieron cargar las consultas.</p>
        ) : ultimas.length === 0 ? (
          <p className="text-muted-foreground">Sin consultas anteriores.</p>
        ) : (
          <ul className="space-y-2">
            {ultimas.map((c) => (
              <li key={c.id} className="flex gap-2">
                <span className="shrink-0 text-muted-foreground tabular-nums">{formatDate(c.fecha)}</span>
                {/* Nueva pestaña: no se pierde lo escrito en el formulario. */}
                <Link
                  to={`/consultations/${c.id}`}
                  target="_blank"
                  rel="noopener"
                  className="min-w-0 text-primary hover:underline"
                >
                  {c.diagnostico}
                  {c.cie10 ? ` (${c.cie10})` : ''}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function Dato({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="line-clamp-4 break-words whitespace-pre-line">
        {children || <span className="text-muted-foreground">—</span>}
      </dd>
    </div>
  )
}
