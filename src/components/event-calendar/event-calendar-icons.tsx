import { ChevronLeftIcon, ChevronRightIcon, XIcon } from 'lucide-react'

export function EventCalendarPrevIcon() {
  return <ChevronLeftIcon />
}

export function EventCalendarNextIcon() {
  return <ChevronRightIcon />
}

export function EventCalendarCloseIcon() {
  return (
    <XIcon className="size-5 text-muted-foreground group-hover:text-foreground group-focus-visible:text-foreground" />
  )
}
