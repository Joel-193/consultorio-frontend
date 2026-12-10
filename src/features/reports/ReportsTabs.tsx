import { CalendarCheckIcon, CalendarRangeIcon, ChartColumnIcon, LayoutDashboardIcon, UsersIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '@/auth/useAuth'
import { can } from '@/auth/permissions'
import { cn } from '@/lib/utils'

const TABS = [
  { to: '/reports', label: 'Resumen', icon: LayoutDashboardIcon },
  { to: '/reports/income', label: 'Ingresos', icon: ChartColumnIcon },
  { to: '/reports/patients', label: 'Pacientes', icon: UsersIcon },
  { to: '/reports/appointments', label: 'Citas', icon: CalendarCheckIcon },
  { to: '/reports/availability', label: 'Disponibilidad', icon: CalendarRangeIcon },
]

/** Selector de reportes. «Ingresos» y «Disponibilidad» solo para admin y médico. */
export function ReportsTabs() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  const tabs = TABS.filter((tab) => {
    if (tab.to === '/reports/availability') return can.viewAvailability(user?.rol)
    if (tab.to === '/reports/income') return can.viewIncome(user?.rol)
    return true
  })
  return (
    <nav aria-label="Vista de reportes" className="inline-flex max-w-full overflow-x-auto rounded-lg bg-muted p-1 text-muted-foreground">
      {tabs.map(({ to, label, icon: Icon }) => {
        const active = pathname === to
        return (
          <Link
            key={to}
            to={to}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors',
              active ? 'bg-background text-foreground shadow-sm' : 'hover:text-foreground',
            )}
          >
            <Icon className="size-4" />
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
