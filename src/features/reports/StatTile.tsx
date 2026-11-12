import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

/** Un número destacado con su etiqueta y una nota corta. */
export function StatTile({
  label,
  value,
  note,
  icon: Icon,
  className,
}: {
  label: string
  value: ReactNode
  note?: ReactNode
  icon: LucideIcon
  className?: string
}) {
  return (
    <Card className={cn('gap-2 py-4', className)}>
      <CardContent className="space-y-1 px-4">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Icon className="size-4" aria-hidden />
          {label}
        </p>
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </CardContent>
    </Card>
  )
}
