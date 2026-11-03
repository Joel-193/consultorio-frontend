import { CheckIcon, MonitorIcon, MoonIcon, SunIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { THEME_LABELS, type Theme } from './theme'
import { useTheme } from './useTheme'

const ICONS: Record<Theme, typeof SunIcon> = {
  light: SunIcon,
  dark: MoonIcon,
  system: MonitorIcon,
}

const OPTIONS: Theme[] = ['light', 'dark', 'system']

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme()
  const CurrentIcon = ICONS[theme]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" className={className} aria-label={`Tema: ${THEME_LABELS[theme]}`} title="Cambiar tema">
          <CurrentIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {OPTIONS.map((option) => {
          const Icon = ICONS[option]
          return (
            <DropdownMenuItem key={option} onSelect={() => setTheme(option)}>
              <Icon />
              {THEME_LABELS[option]}
              {theme === option && <CheckIcon className="ml-auto" />}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
