import { CalendarPlusIcon, UserPlusIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useTodayAgenda } from '@/features/appointments/api'
import { TodayAppointments } from './TodayAppointments'
import { TodayHeader } from './TodayHeader'

/** Inicio de la secretaria: citas de hoy sin datos clínicos y accesos a crear citas y pacientes. */
export function SecretaryHome() {
  const query = useTodayAgenda()

  return (
    <div className="mx-auto w-full max-w-4xl">
      <TodayHeader
        actions={
          <>
            <Button asChild>
              <Link to="/appointments/new" state={{ from: '/' }}>
                <CalendarPlusIcon />
                Nueva cita
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/patients/new" state={{ list: '/' }}>
                <UserPlusIcon />
                Nuevo paciente
              </Link>
            </Button>
          </>
        }
      />
      <TodayAppointments query={query} showPhone />
    </div>
  )
}
