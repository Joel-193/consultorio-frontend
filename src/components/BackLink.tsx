import { ArrowLeftIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

/** Enlace "← Volver" sobre el título de una página. */
export function BackLink({ to, label, state }: { to: string; label: string; state?: unknown }) {
  return (
    <Button variant="ghost" size="sm" asChild className="-ml-2 text-muted-foreground">
      <Link to={to} state={state}>
        <ArrowLeftIcon />
        {label}
      </Link>
    </Button>
  )
}
