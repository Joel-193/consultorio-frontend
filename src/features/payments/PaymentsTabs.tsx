import { CalculatorIcon, ListIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '@/auth/useAuth'
import { can } from '@/auth/permissions'
import { cn } from '@/lib/utils'

const TABS = [
  { to: '/payments', label: 'Pagos', icon: ListIcon },
  { to: '/payments/cash-closing', label: 'Cierre de caja', icon: CalculatorIcon },
]

/** Selector "Pagos | Cierre de caja". El admin solo ve «Cierre de caja» (la lista de pagos es de la secretaria). */
export function PaymentsTabs() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  const tabs = TABS.filter((tab) => tab.to !== '/payments' || can.viewPaymentList(user?.rol))
  return (
    <nav aria-label="Vista de pagos" className="inline-flex rounded-lg bg-muted p-1 text-muted-foreground">
      {tabs.map(({ to, label, icon: Icon }) => {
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
