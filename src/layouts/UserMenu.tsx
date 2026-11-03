import { ChevronDownIcon, Loader2Icon, LogOutIcon, MailIcon, ShieldCheckIcon } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '@/auth/useAuth'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ROL_LABELS } from '@/types/user'

function initials(nombre: string) {
  const parts = nombre.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?'
}

/** Menú del usuario en la barra superior: datos de la sesión y cerrar sesión. */
export function UserMenu() {
  const { user, logout } = useAuth()
  const [loggingOut, setLoggingOut] = useState(false)
  if (!user) return null

  const handleLogout = async () => {
    setLoggingOut(true)
    await logout()
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="h-10 min-w-0 gap-2 rounded-full pr-2 pl-1 sm:pr-3"
          aria-label={`Usuario: ${user.nombre}`}
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            {initials(user.nombre)}
          </span>
          <span className="hidden min-w-0 text-left leading-tight sm:block">
            <span className="block max-w-36 truncate text-sm font-medium lg:max-w-48">{user.nombre}</span>
            <span className="block truncate text-xs font-normal text-muted-foreground">{ROL_LABELS[user.rol]}</span>
          </span>
          <ChevronDownIcon className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="space-y-1.5 py-2 font-normal">
          <p className="text-sm leading-snug font-semibold break-words text-foreground">{user.nombre}</p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <MailIcon className="size-3.5 shrink-0" />
            <span className="truncate">{user.email}</span>
          </p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheckIcon className="size-3.5 shrink-0" />
            {ROL_LABELS[user.rol]}
          </p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" disabled={loggingOut} onSelect={handleLogout}>
          {loggingOut ? <Loader2Icon className="animate-spin" /> : <LogOutIcon />}
          Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
