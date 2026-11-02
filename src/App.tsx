import { Route, Routes } from 'react-router'
import { LoginPage } from '@/auth/LoginPage'
import { RequireAuth } from '@/auth/RequireAuth'
import { ModulePlaceholder } from '@/components/ModulePlaceholder'
import { NotFoundPage } from '@/components/StatusPages'
import { HomePage } from '@/features/home/HomePage'
import { AppLayout } from '@/layouts/AppLayout'
import { navItem } from '@/layouts/navigation'

/** Ruta de un módulo del menú, con los roles definidos en navigation.ts. */
function moduleRoute(to: string) {
  const item = navItem(to)
  return (
    <Route key={to} element={<RequireAuth roles={item.roles} />}>
      <Route path={`${to}/*`} element={<ModulePlaceholder title={item.label} />} />
    </Route>
  )
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          {['/patients', '/appointments', '/schedule/hours', '/schedule/blocks', '/users'].map(moduleRoute)}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}
