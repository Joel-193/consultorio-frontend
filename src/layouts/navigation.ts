import {
  ActivityIcon,
  CalendarDaysIcon,
  CalendarOffIcon,
  ChartColumnIcon,
  ClockIcon,
  HouseIcon,
  ReceiptIcon,
  StethoscopeIcon,
  ShieldCheckIcon,
  UserCogIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react'
import { matchPath } from 'react-router'
import type { Rol } from '@/types/user'

export interface NavItem {
  to: string
  label: string
  /** Texto de la tarjeta en el Inicio del administrador. */
  description?: string
  icon: LucideIcon
  /** Roles que ven la opción y pueden entrar a la ruta (tabla de permisos de API.md). */
  roles: Rol[]
  /** Nombre distinto para algún rol (mismo módulo y ruta). */
  labelPorRol?: Partial<Record<Rol, string>>
}

/** Nombre del módulo para el rol: el médico ve «Bloqueo de agenda» donde los demás ven «Días no laborables». */
export const navLabel = (item: NavItem, rol: Rol | undefined) => (rol && item.labelPorRol?.[rol]) ?? item.label

const TODOS: Rol[] = ['admin', 'medico', 'secretaria']

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Inicio', icon: HouseIcon, roles: TODOS },
  { to: '/patients', label: 'Pacientes', icon: UsersIcon, roles: ['medico', 'secretaria'] },
  { to: '/appointments', label: 'Agenda', icon: CalendarDaysIcon, roles: ['medico', 'secretaria'] },
  {
    to: '/payments',
    label: 'Pagos',
    description: 'Consulte los pagos, los recibos y el cierre de caja.',
    icon: ReceiptIcon,
    roles: ['admin', 'secretaria'],
  },
  {
    to: '/reports',
    label: 'Reportes',
    description: 'Resumen del consultorio e ingresos por mes o por año.',
    icon: ChartColumnIcon,
    roles: TODOS,
  },
  { to: '/schedule/hours', label: 'Horario de atención', description: 'Defina los turnos de cada día.', icon: ClockIcon, roles: TODOS },
  {
    to: '/schedule/blocks',
    label: 'Días no laborables',
    labelPorRol: { medico: 'Bloqueo de agenda' },
    description: 'Registre feriados, vacaciones y otros cierres del consultorio.',
    icon: CalendarOffIcon,
    roles: TODOS,
  },
  {
    to: '/consultation-types',
    label: 'Tipos de consulta',
    description: 'Catálogo de tipos de consulta y su duración sugerida.',
    icon: StethoscopeIcon,
    roles: ['admin'],
  },
  { to: '/users', label: 'Usuarios', description: 'Cree y administre las cuentas del personal.', icon: UserCogIcon, roles: ['admin'] },
  {
    to: '/estado',
    label: 'Estado del sistema',
    description: 'Versión, vencimiento de la sesión y últimos avisos.',
    icon: ActivityIcon,
    roles: ['admin'],
  },
  {
    to: '/audit',
    label: 'Auditoría',
    description: 'Bitácora de accesos y cambios de datos clínicos.',
    icon: ShieldCheckIcon,
    roles: ['admin'],
  },
]

export const navItem = (to: string) => NAV_ITEMS.find((item) => item.to === to)!

export const itemsForRol = (rol: Rol) => NAV_ITEMS.filter((item) => item.roles.includes(rol))

/** Opción del menú a la que pertenece una ruta (`/patients/5` → Pacientes). */
export function findNavItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => matchPath({ path: item.to, end: item.to === '/' }, pathname))
}

/** ¿Puede el rol entrar a esta ruta? Rutas fuera del menú se dejan pasar (404 o validación propia). */
export function canAccess(pathname: string, rol: Rol) {
  const item = findNavItem(pathname)
  return !item || item.roles.includes(rol)
}
