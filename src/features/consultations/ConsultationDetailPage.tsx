import { FileSearchIcon, PencilIcon, UserIcon } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { BackLink } from '@/components/BackLink'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { DeletedPatientBadge } from '@/features/appointments/status'
import { ConsultationPaymentBadge } from '@/features/payments/status'
import { Item } from '@/features/medical-history/HistoryTab'
import { ConsultationControlCard } from '@/features/pregnancies/ConsultationControlCard'
import { ApiError } from '@/lib/api'
import { formatDate, formatDateTime } from '@/lib/dates'
import { useConsultation } from './api'
import { backLabel, useClinicalNav } from './navigation'

/** `/consultations/:id` (solo médico). */
export function ConsultationDetailPage() {
  const id = Number(useParams().id)
  const { user } = useAuth()
  const query = useConsultation(id)
  const c = query.data
  const { from, list } = useClinicalNav(c ? `/patients/${c.patient.id}?tab=consultas` : '/patients')
  const back = <BackLink to={from} state={{ list }} label={backLabel(from)} />

  if (query.isLoading) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4">
        {back}
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    )
  }

  if (query.isError || !c) {
    const notFound = !query.error || (query.error instanceof ApiError && query.error.status === 404)
    return (
      <div className="mx-auto w-full max-w-4xl">
        {back}
        <Card className="mt-2">
          {notFound ? (
            <EmptyState icon={FileSearchIcon} title="Consulta no encontrada" description="La consulta no existe." />
          ) : (
            <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
          )}
        </Card>
      </div>
    )
  }

  const self = `/consultations/${c.id}`
  const corregida = c.updated_at !== c.created_at

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader
        back={back}
        title={`Consulta del ${formatDate(c.fecha)}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span>{c.patient.nombre_completo}</span>
            <Badge variant="secondary" className="font-mono">
              {c.patient.numero_historia}
            </Badge>
            {c.patient.deleted_at && <DeletedPatientBadge />}
            <ConsultationPaymentBadge estado={c.estado_pago} />
          </span>
        }
        actions={
          <>
            <Button asChild variant="outline">
              <Link to={`/patients/${c.patient.id}?tab=consultas`} state={{ list }}>
                <UserIcon />
                Ficha del paciente
              </Link>
            </Button>
            {can.editConsultation(user, c) && (
              <Button asChild>
                <Link to={`${self}/edit`} state={{ from: self, list }}>
                  <PencilIcon />
                  Corregir
                </Link>
              </Button>
            )}
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>{c.diagnostico}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Item label="Motivo">{c.motivo}</Item>
            <Item label="CIE-10">{c.cie10 && <span className="font-mono">{c.cie10}</span>}</Item>
            <div className="sm:col-span-2">
              <Item label="Examen físico">{c.examen_fisico}</Item>
            </div>
            <div className="sm:col-span-2">
              <Item label="Diagnóstico">{c.diagnostico}</Item>
            </div>
            <div className="sm:col-span-2">
              <Item label="Tratamiento">{c.tratamiento}</Item>
            </div>
            <div className="sm:col-span-2">
              <Item label="Indicaciones">{c.indicaciones}</Item>
            </div>
          </dl>
        </CardContent>
      </Card>

      <ConsultationControlCard consulta={c} canEdit={can.editClinical(user?.rol, c.patient)} list={list} />

      <p className="mt-4 text-xs text-muted-foreground">
        Registrada por {c.medico.nombre} el {formatDateTime(c.created_at)}
        {c.appointment_id ? ' desde una cita' : ''}
        {corregida ? ` · Corregida el ${formatDateTime(c.updated_at)}` : ''}
      </p>
    </div>
  )
}
