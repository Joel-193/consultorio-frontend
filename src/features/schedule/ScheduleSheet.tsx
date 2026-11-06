import { XIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'

interface ScheduleSheetProps {
  open: boolean
  title: string
  description: string
  /** Mientras guarda, no se puede cerrar. */
  busy: boolean
  onClose: () => void
  /** El formulario se monta al abrir, así siempre empieza con sus valores iniciales. */
  children: ReactNode
}

/** Panel de los formularios: no se cierra con clic fuera ni con Escape, para no perder lo escrito. */
export function ScheduleSheet({ open, title, description, busy, onClose, children }: ScheduleSheetProps) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && !busy && onClose()}>
      <SheetContent
        showCloseButton={false}
        className="w-full overflow-y-auto"
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
      >
        <SheetHeader className="pr-12">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="absolute top-3 right-3"
          aria-label="Cerrar"
          disabled={busy}
          onClick={onClose}
        >
          <XIcon />
        </Button>
        {open && children}
      </SheetContent>
    </Sheet>
  )
}
