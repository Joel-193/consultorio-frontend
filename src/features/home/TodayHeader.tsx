import type { ReactNode } from 'react'
import { PageHeader } from '@/components/PageHeader'
import { formatDateLong, todayApi } from '@/lib/dates'

/** Encabezado de Inicio con la fecha de hoy en la zona del consultorio. */
export function TodayHeader({ actions }: { actions?: ReactNode }) {
  const fecha = formatDateLong(todayApi())
  return <PageHeader title={fecha.charAt(0).toUpperCase() + fecha.slice(1)} actions={actions} />
}
