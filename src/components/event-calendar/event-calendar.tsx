import { useCalendarController, type CalendarOptions } from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/react/daygrid'
import interactionPlugin from '@fullcalendar/react/interaction'
import listPlugin from '@fullcalendar/react/list'
import esLocale from '@fullcalendar/react/locales/es'
import timeGridPlugin from '@fullcalendar/react/timegrid'
import type { ReactNode } from 'react'
import { EventCalendarCloseIcon } from '@/components/event-calendar/event-calendar-icons'
import { EventCalendarToolbar, type CalendarViewOption } from '@/components/event-calendar/event-calendar-toolbar'
import { EventCalendarViews } from '@/components/ui/event-calendar-views'
import { cn } from '@/lib/utils'

/** Solo plugins gratuitos (MIT) de FullCalendar v7. */
const plugins = [dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]

export interface EventCalendarProps
  extends Omit<CalendarOptions, 'class' | 'className' | 'headerToolbar' | 'footerToolbar' | 'plugins' | 'initialView' | 'locale'> {
  className?: string
  /** Vistas del selector; la primera es la inicial si no se indica `initialView`. */
  viewTabs: CalendarViewOption[]
  initialView?: string
  /** Contenido junto al título (p. ej. "Actualizando…"). */
  status?: ReactNode
}

/** Calendario (registro shadcn de FullCalendar v7, en español y con los tokens del tema). */
export function EventCalendar({ viewTabs, initialView, status, className, ...options }: EventCalendarProps) {
  const controller = useCalendarController()

  return (
    <div className={cn('flex flex-col rounded-xl border bg-card text-card-foreground', className)}>
      <EventCalendarToolbar className="p-3 sm:p-4" controller={controller} views={viewTabs} status={status} />
      <div className="min-h-0 grow">
        <EventCalendarViews
          controller={controller}
          plugins={plugins}
          locale={esLocale}
          initialView={initialView ?? viewTabs[0].view}
          navLinkDayClick="timeGridDay"
          navLinkWeekClick="timeGridWeek"
          popoverCloseContent={() => <EventCalendarCloseIcon />}
          borderlessX
          borderlessBottom
          {...options}
        />
      </div>
    </div>
  )
}
