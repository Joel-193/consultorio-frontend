import { initials } from '@/lib/initials'
import { cn } from '@/lib/utils'
import type { User } from '@/types/user'

const SIZES = {
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-24 text-2xl',
} as const

interface UserAvatarProps {
  user: Pick<User, 'nombre' | 'foto'>
  size?: keyof typeof SIZES
  className?: string
}

/** Foto del usuario o, si no tiene, sus iniciales sobre el color primario. */
export function UserAvatar({ user, size = 'sm', className }: UserAvatarProps) {
  const classes = cn('shrink-0 rounded-full', SIZES[size], className)

  if (user.foto) {
    return <img src={user.foto} alt="" className={cn(classes, 'bg-muted object-cover')} />
  }

  return (
    <span
      aria-hidden
      className={cn(classes, 'flex items-center justify-center bg-primary font-semibold text-primary-foreground')}
    >
      {initials(user.nombre)}
    </span>
  )
}
