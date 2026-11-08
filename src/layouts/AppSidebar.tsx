import { StethoscopeIcon, XIcon } from 'lucide-react'
import { NavLink, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar'
import type { Rol } from '@/types/user'
import { findNavItem, itemsForRol, navLabel } from './navigation'

/**
 * Barra lateral: solo navegación, filtrada por rol. Sin datos de sesión.
 * Escritorio: fija y colapsable a íconos. Móvil: panel deslizable.
 */
export function AppSidebar({ rol }: { rol: Rol }) {
  const { pathname } = useLocation()
  const { isMobile, setOpenMobile } = useSidebar()
  const active = findNavItem(pathname)

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-16 flex-row items-center gap-3 border-b border-sidebar-border px-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-2">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-sm group-data-[collapsible=icon]:size-8">
          <StethoscopeIcon className="size-5 group-data-[collapsible=icon]:size-4" />
        </div>
        <div className="min-w-0 flex-1 leading-tight group-data-[collapsible=icon]:hidden">
          <p className="truncate text-sm font-bold tracking-wide">Consultorio</p>
          <p className="truncate text-xs text-sidebar-muted-foreground">Dr. Freddy Pin P. · Ginecología</p>
        </div>
        {isMobile && (
          <Button
            variant="ghost"
            size="icon"
            className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            onClick={() => setOpenMobile(false)}
            aria-label="Cerrar menú"
          >
            <XIcon />
          </Button>
        )}
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-muted-foreground uppercase tracking-wider">
            Menú principal
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {itemsForRol(rol).map((item) => (
                <SidebarMenuItem key={item.to}>
                  <SidebarMenuButton
                    asChild
                    isActive={active?.to === item.to}
                    tooltip={navLabel(item, rol)}
                    className="relative h-10 before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-sidebar-primary before:opacity-0 before:transition-opacity data-active:font-semibold data-active:before:opacity-100 group-data-[collapsible=icon]:before:hidden"
                  >
                    <NavLink to={item.to} end={item.to === '/'} onClick={() => setOpenMobile(false)}>
                      <item.icon />
                      <span>{navLabel(item, rol)}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail title="Contraer o expandir menú" />
    </Sidebar>
  )
}
