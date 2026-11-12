import { ChartColumnIcon, LayoutDashboardIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { cn } from '@/lib/utils'

const TABS = [
  { to: '/reports', label: 'Resumen', icon: LayoutDashboardIcon },
  { to: '/reports/income', label: 'Ingresos', icon: ChartColumnIcon },
]

/** Selector "Resumen | Ingresos". */
export function ReportsTabs() {
  const { pathname } = useLocation()
  return (
    <nav aria-label="Vista de reportes" className="inline-flex rounded-lg bg-muted p-1 text-muted-foreground">
      {TABS.map(({ to, label, icon: Icon }) => {
        const active = pathname === to
        return (
          <Link
            key={to}
            to={to}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors',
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
