import { LogOutIcon } from 'lucide-react'
import { useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { useAuth } from '@/auth/useAuth'
import { ThemeToggle } from '@/theme/ThemeToggle'
import { ROL_LABELS } from '@/types/user'
import { AppSidebar } from './AppSidebar'
import { findNavItem } from './navigation'

/** Layout de todas las páginas protegidas: barra lateral + barra superior + contenido. */
export function AppLayout() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const [loggingOut, setLoggingOut] = useState(false)
  const title = findNavItem(pathname)?.label ?? 'Página no encontrada'

  if (!user) return null

  const handleLogout = async () => {
    setLoggingOut(true)
    await logout()
  }

  return (
    <SidebarProvider>
      <AppSidebar rol={user.rol} />
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-3 sm:px-4">
          <SidebarTrigger className="md:hidden" aria-label="Abrir menú" />
          <h1 className="min-w-0 flex-1 truncate text-base font-semibold">{title}</h1>
          <ThemeToggle />
          <div className="min-w-0 max-w-40 text-right leading-tight sm:max-w-56">
            <p className="truncate text-sm font-medium">{user.nombre}</p>
            <p className="truncate text-xs text-muted-foreground">{ROL_LABELS[user.rol]}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleLogout}
            disabled={loggingOut}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
          >
            <LogOutIcon />
          </Button>
        </header>
        <main className="flex flex-1 flex-col p-4 sm:p-6">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
