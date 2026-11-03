import type { CalendarController } from '@fullcalendar/react'
import type { ReactNode } from 'react'
import { EventCalendarNextIcon, EventCalendarPrevIcon } from '@/components/event-calendar/event-calendar-icons'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

export interface CalendarViewOption {
  /** Tipo de vista de FullCalendar (`timeGridWeek`, `listDay`...). */
  view: string
  label: string
}

export interface EventCalendarToolbarProps {
  className?: string
  controller: CalendarController
  views: CalendarViewOption[]
  /** Contenido extra a la derecha del título (p. ej. indicador de carga). */
  status?: ReactNode
}

/** Barra del calendario: Hoy, anterior/siguiente, título y selector de vista. */
export function EventCalendarToolbar({ className, controller, views, status }: EventCalendarToolbarProps) {
  const buttons = controller.getButtonState()

  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-3', className)}>
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <Button onClick={() => controller.today()} aria-label={buttons.today.hint} variant="outline">
          {buttons.today.text}
        </Button>
        <div className="flex items-center">
          <Button
            onClick={() => controller.prev()}
            disabled={buttons.prev.isDisabled}
            aria-label={buttons.prev.hint}
            variant="ghost"
            size="icon"
          >
            <EventCalendarPrevIcon />
          </Button>
          <Button
            onClick={() => controller.next()}
            disabled={buttons.next.isDisabled}
            aria-label={buttons.next.hint}
            variant="ghost"
            size="icon"
          >
            <EventCalendarNextIcon />
          </Button>
        </div>
        <h3 className="truncate text-base font-medium first-letter:uppercase sm:text-xl">{controller.view?.title}</h3>
        {status}
      </div>
      {views.length > 1 && (
        <Tabs value={controller.view?.type ?? views[0].view}>
          <TabsList>
            {views.map(({ view, label }) => (
              <TabsTrigger key={view} value={view} onClick={() => controller.changeView(view)}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
    </div>
  )
}
