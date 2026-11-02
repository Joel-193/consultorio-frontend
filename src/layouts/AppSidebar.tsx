import { StethoscopeIcon } from 'lucide-react'
import { NavLink, useLocation } from 'react-router'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import type { Rol } from '@/types/user'
import { findNavItem, itemsForRol } from './navigation'

/** Barra lateral: solo navegación, filtrada por rol. Sin datos de sesión. */
export function AppSidebar({ rol }: { rol: Rol }) {
  const { pathname } = useLocation()
  const { setOpenMobile } = useSidebar()
  const active = findNavItem(pathname)

  return (
    <Sidebar>
      <SidebarHeader className="h-14 flex-row items-center gap-2 border-b border-sidebar-border px-4">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
          <StethoscopeIcon className="size-4" />
        </div>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-semibold">Consultorio</p>
          <p className="truncate text-xs text-muted-foreground">Dr. Freddy Pin P.</p>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {itemsForRol(rol).map((item) => (
                <SidebarMenuItem key={item.to}>
                  <SidebarMenuButton asChild isActive={active?.to === item.to}>
                    <NavLink to={item.to} end={item.to === '/'} onClick={() => setOpenMobile(false)}>
                      <item.icon />
                      <span>{item.label}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  )
}
