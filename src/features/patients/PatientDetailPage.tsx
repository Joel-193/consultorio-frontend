import { ArchiveIcon, PencilIcon, ReceiptIcon, UserRoundXIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { BackLink } from '@/components/BackLink'
import { EmptyState, ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DeletedPatientBadge } from '@/features/appointments/status'
import { ConsultationsTab } from '@/features/consultations/ConsultationsTab'
import { HistoryTab } from '@/features/medical-history/HistoryTab'
import { PregnanciesTab } from '@/features/pregnancies/PregnanciesTab'
import { ApiError } from '@/lib/api'
import { formatDate, formatDateTime } from '@/lib/dates'
import { ESTADO_CIVIL_LABELS, type Patient } from '@/types/patient'
import { usePatient } from './api'
import { DeletePatientButton } from './DeletePatientButton'
import { usePatientNav } from './navigation'

const TABS = ['datos', 'historia', 'consultas', 'embarazos'] as const
type Tab = (typeof TABS)[number]

/**
 * `/patients/:id` — ficha del paciente. El médico ve además las pestañas "Historia clínica",
 * "Consultas" y "Embarazos" (`?tab=`) y, si el paciente fue eliminado, la ficha en solo lectura.
 */
export function PatientDetailPage() {
  const id = Number(useParams().id)
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const tabParam = params.get('tab') as Tab | null
  const tab: Tab = tabParam && TABS.includes(tabParam) ? tabParam : 'datos'
  const query = usePatient(id)
  const { list, listLabel } = usePatientNav()
  const back = <BackLink to={list} label={listLabel} />

  if (query.isLoading) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4">
        {back}
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  }

  const invalidId = !Number.isInteger(id) || id <= 0
  if (query.isError || invalidId) {
    const notFound = invalidId || (query.error instanceof ApiError && query.error.status === 404)
    return (
      <div className="mx-auto w-full max-w-4xl">
        {back}
        <Card className="mt-2">
          {notFound ? (
            <EmptyState
              icon={UserRoundXIcon}
              title="Paciente no encontrado"
              description="El paciente no existe o fue eliminado."
              action={
                <Button asChild variant="outline">
                  <Link to={list}>Ver pacientes</Link>
                </Button>
              }
            />
          ) : (
            <ErrorState message={query.error?.message ?? ''} onRetry={() => query.refetch()} />
          )}
        </Card>
      </div>
    )
  }

  const patient = query.data
  if (!patient) return null

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader
        back={back}
        title={patient.nombre_completo}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="font-mono">
              {patient.numero_historia}
            </Badge>
            <span>CI {patient.cedula}</span>
            <span aria-hidden>·</span>
            <span>{patient.edad} años</span>
            {patient.deleted_at && <DeletedPatientBadge />}
          </span>
        }
        actions={
          can.managePatients(user?.rol) && !patient.deleted_at && <PatientActions patient={patient} list={list} />
        }
      />

      {patient.deleted_at && (
        <Alert className="mb-4">
          <ArchiveIcon />
          <AlertTitle>Paciente eliminado</AlertTitle>
          <AlertDescription>
            Eliminado el {formatDateTime(patient.deleted_at)}. La ficha, la historia clínica y las consultas se
            muestran en solo lectura.
          </AlertDescription>
        </Alert>
      )}

      {can.viewClinical(user?.rol) ? (
        <Tabs
          value={tab}
          // Cambiar de pestaña no deja una entrada nueva en el historial ni arrastra la página de la tabla.
          onValueChange={(next) => setParams(next === 'datos' ? {} : { tab: next }, { replace: true, state: { list } })}
        >
          <TabsList className="mb-4">
            <TabsTrigger value="datos">Datos</TabsTrigger>
            <TabsTrigger value="historia">Historia clínica</TabsTrigger>
            <TabsTrigger value="consultas">Consultas</TabsTrigger>
            <TabsTrigger value="embarazos">Embarazos</TabsTrigger>
          </TabsList>
          <TabsContent value="datos">
            <PatientData patient={patient} />
          </TabsContent>
          <TabsContent value="historia">
            <HistoryTab patientId={patient.id} canEdit={can.editClinical(user?.rol, patient)} list={list} />
          </TabsContent>
          <TabsContent value="consultas">
            <ConsultationsTab patientId={patient.id} canCreate={can.editClinical(user?.rol, patient)} list={list} />
          </TabsContent>
          <TabsContent value="embarazos">
            <PregnanciesTab
              patientId={patient.id}
              patientName={patient.nombre_completo}
              canEdit={can.editClinical(user?.rol, patient)}
              list={list}
            />
          </TabsContent>
        </Tabs>
      ) : (
        <PatientData patient={patient} />
      )}
    </div>
  )
}

function PatientData({ patient }: { patient: Patient }) {
  return (
    <>
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Datos personales</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Item label="Nombres">{patient.nombres}</Item>
              <Item label="Apellidos">{patient.apellidos}</Item>
              <Item label="Cédula">{patient.cedula}</Item>
              <Item label="Fecha de nacimiento">
                {formatDate(patient.fecha_nacimiento)} ({patient.edad} años)
              </Item>
              <Item label="Estado civil">
                {patient.estado_civil ? ESTADO_CIVIL_LABELS[patient.estado_civil] : null}
              </Item>
              <Item label="Ocupación">{patient.ocupacion}</Item>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Contacto</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <Item label="Teléfono">
                {patient.telefono && (
                  <a href={`tel:${patient.telefono}`} className="text-primary hover:underline">
                    {patient.telefono}
                  </a>
                )}
              </Item>
              <Item label="Correo electrónico">
                {patient.email && (
                  <a href={`mailto:${patient.email}`} className="break-all text-primary hover:underline">
                    {patient.email}
                  </a>
                )}
              </Item>
              <Item label="Dirección">{patient.direccion}</Item>
            </dl>
          </CardContent>
        </Card>
      </div>

      <p className="mt-4 text-xs text-muted-foreground">
        Registrado el {formatDateTime(patient.created_at)} · Última actualización {formatDateTime(patient.updated_at)}
      </p>
    </>
  )
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="text-sm break-words">{children || <span className="text-muted-foreground">—</span>}</dd>
    </div>
  )
}

function PatientActions({ patient, list }: { patient: Patient; list: string }) {
  const navigate = useNavigate()

  return (
    <>
      {/* Historial de pagos del paciente (RF20): el listado de pagos busca por n.º de historia. */}
      <Button asChild variant="outline">
        <Link to={`/payments?search=${encodeURIComponent(patient.numero_historia)}`}>
          <ReceiptIcon />
          Pagos
        </Link>
      </Button>
      <Button asChild variant="outline">
        <Link to={`/patients/${patient.id}/edit`} state={{ from: `/patients/${patient.id}`, list }}>
          <PencilIcon />
          Editar
        </Link>
      </Button>
      <DeletePatientButton variant="button" patient={patient} onDeleted={() => navigate(list, { replace: true })} />
    </>
  )
}
