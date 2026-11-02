import { Loader2Icon } from 'lucide-react'

export function FullScreenLoader({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div role="status" className="flex min-h-svh items-center justify-center gap-2 bg-background text-muted-foreground">
      <Loader2Icon className="size-5 animate-spin" />
      <span className="text-sm">{label}</span>
    </div>
  )
}
