import { MenuIcon, UserRoundCogIcon } from 'lucide-react'
import { useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Button } from '@/components/ui/button'
import { SidebarInset, SidebarProvider, useSidebar } from '@/components/ui/sidebar'
import { useAuth } from '@/auth/useAuth'
import { NotificationBell } from '@/features/notifications/NotificationBell'
import { ThemeToggle } from '@/theme/ThemeToggle'
import { AppSidebar } from './AppSidebar'
import { findNavItem, navLabel } from './navigation'
import { UserMenu } from './UserMenu'

/**
 * Estado inicial de la barra lateral en escritorio: la última elección del usuario
 * (cookie de shadcn) o, si no hay, expandida en laptop/PC y colapsada en tablet.
 */
function initialSidebarOpen() {
  const saved = document.cookie.match(/(?:^|;\s*)sidebar_state=(true|false)/)
  if (saved) return saved[1] === 'true'
  return window.matchMedia('(min-width: 1024px)').matches
}

/** Layout de todas las páginas protegidas: barra lateral + barra superior + contenido. */
export function AppLayout() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [defaultOpen] = useState(initialSidebarOpen)
  if (!user) return null

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AppSidebar rol={user.rol} />
      <SidebarInset className="min-w-0 bg-background">
        <TopBar />
        <main className="flex flex-1 flex-col px-3 pb-6 sm:px-4 lg:px-6">
          {/* Un error en una página no tumba el menú: la clave por ruta lo reinicia al navegar. */}
          <ErrorBoundary key={pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}

function TopBar() {
  const { pathname } = useLocation()
  const { toggleSidebar, isMobile } = useSidebar()
  const { user } = useAuth()
  // Las consultas se abren desde la ficha del paciente: en el encabezado cuentan como «Pacientes».
  const item = findNavItem(pathname.startsWith('/consultations/') ? '/patients' : pathname)
  // «Mi perfil» no está en el menú lateral: se abre desde el menú del usuario.
  const isProfile = pathname === '/profile'
  const title = isProfile ? 'Mi perfil' : item ? navLabel(item, user?.rol) : 'Página no encontrada'
  const Icon = isProfile ? UserRoundCogIcon : item?.icon

  return (
    <div className="sticky top-0 z-20 bg-background/85 px-3 pt-3 pb-3 backdrop-blur-sm sm:px-4 sm:pt-4 lg:px-6">
      <header className="flex h-16 items-center gap-2 rounded-2xl border border-border bg-card px-2 text-card-foreground shadow-sm sm:gap-3 sm:px-3">
        <Button
          variant="ghost"
          size="icon"
          className="size-10 shrink-0 rounded-xl text-primary hover:bg-accent hover:text-accent-foreground"
          onClick={toggleSidebar}
          aria-label={isMobile ? 'Abrir menú' : 'Contraer o expandir menú'}
          title="Menú"
        >
          <MenuIcon className="size-5" />
        </Button>
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {Icon && (
            <span className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground sm:flex">
              <Icon className="size-4.5" />
            </span>
          )}
          <h1 className="truncate text-base font-semibold sm:text-lg">{title}</h1>
        </div>
        <NotificationBell />
        <ThemeToggle className="size-10 shrink-0 rounded-full" />
        <UserMenu />
      </header>
    </div>
  )
}
