import { UserRoundXIcon } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { todayApi } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { useScheduleBlocks } from './api'
import { absenceSummary } from './schedule-utils'

/** Aviso de las ausencias del doctor de hoy (p. ej. «Doctor ausente hoy 10:00–11:00 · Compras»). Sin ausencias, nada. */
export function TodayAbsencesNotice({ className }: { className?: string }) {
  const hoy = todayApi()
  const { data } = useScheduleBlocks({ tipo: 'ausencia_medico', from: hoy, to: hoy })
  const ausencias = (data ?? []).filter((b) => b.estado !== 'pasado')
  if (ausencias.length === 0) return null

  return (
    <Alert className={cn('border-ausencia/40 bg-ausencia/10', className)}>
      <UserRoundXIcon />
      <AlertTitle>{ausencias.length === 1 ? 'Ausencia del doctor hoy' : 'Ausencias del doctor hoy'}</AlertTitle>
      <AlertDescription>
        <ul>
          {ausencias.map((b) => (
            <li key={b.id} className="tabular-nums">
              {absenceSummary(b, hoy)}
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  )
}
