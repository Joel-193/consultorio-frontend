import { PlusIcon } from 'lucide-react'
import { can } from '@/auth/permissions'
import { useAuth } from '@/auth/useAuth'
import { ErrorState } from '@/components/ListStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useBusinessHours } from './api'
import { DIAS_SEMANA } from './schedule-utils'

const MAX_TURNOS_POR_DIA = 2

/** `/schedule/hours`: turnos por día. Admin y médico gestionan; la secretaria solo ve. */
export function HoursPage() {
  const { user } = useAuth()
  const query = useBusinessHours()
  const gestiona = can.manageSchedule(user?.rol)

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
                          <p key={h.id} className="tabular-nums">
                            {h.hora_inicio}–{h.hora_fin}
                          </p>
                        ))
                      )}
                    </div>
                    {gestiona && turnos.length < MAX_TURNOS_POR_DIA && (
                      <Button variant="outline" size="sm" className="self-start sm:self-center">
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
    </div>
  )
}
