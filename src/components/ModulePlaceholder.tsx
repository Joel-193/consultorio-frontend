import { ConstructionIcon } from 'lucide-react'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

/** Página provisional de un módulo que aún no se implementa. */
export function ModulePlaceholder({ title }: { title: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ConstructionIcon className="size-5 text-muted-foreground" />
          {title}
        </CardTitle>
        <CardDescription>Este módulo se implementará en un próximo paso.</CardDescription>
      </CardHeader>
    </Card>
  )
}
