import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { LoginPage } from '@/auth/LoginPage'
import { RequireAuth } from '@/auth/RequireAuth'
import { NotFoundPage } from '@/components/StatusPages'
import { AppointmentCreatePage, AppointmentEditPage } from '@/features/appointments/AppointmentFormPages'
import { AppointmentsListPage } from '@/features/appointments/AppointmentsListPage'
import { ConsultationDetailPage } from '@/features/consultations/ConsultationDetailPage'
import { ConsultationTypesPage } from '@/features/consultation-types/ConsultationTypesPage'
import { ConsultationCreatePage, ConsultationEditPage } from '@/features/consultations/ConsultationFormPages'
import { HomePage } from '@/features/home/HomePage'
import { HistoryEditPage } from '@/features/medical-history/HistoryEditPage'
import { PatientDetailPage } from '@/features/patients/PatientDetailPage'
import { PatientCreatePage, PatientEditPage } from '@/features/patients/PatientFormPages'
import { PatientsPage } from '@/features/patients/PatientsPage'
import { CashClosingPage } from '@/features/payments/CashClosingPage'
import { PaymentsIndex } from '@/features/payments/PaymentsPage'
import { AvailabilityReportPage } from '@/features/reports/AvailabilityReportPage'
import { DashboardPage } from '@/features/reports/DashboardPage'
import { AppointmentsReportPage } from '@/features/reports/AppointmentsReportPage'
import { IncomeReportPage } from '@/features/reports/IncomeReportPage'
import { PatientsReportPage } from '@/features/reports/PatientsReportPage'
import { ProfilePage } from '@/features/profile/ProfilePage'
import { BlocksPage } from '@/features/schedule/BlocksPage'
import { HoursPage } from '@/features/schedule/HoursPage'
import { AuditPage } from '@/features/audit/AuditPage'
import { EstadoPage } from '@/features/status/EstadoPage'
import { UserCreatePage, UserEditPage } from '@/features/users/UserFormPages'
import { UsersPage } from '@/features/users/UsersPage'
import { AppLayout } from '@/layouts/AppLayout'
import { navItem } from '@/layouts/navigation'

// FullCalendar solo se descarga al abrir el calendario.
const AgendaPage = lazy(() => import('@/features/appointments/AgendaPage').then((m) => ({ default: m.AgendaPage })))

function CalendarLoading() {
  return <p className="py-12 text-center text-sm text-muted-foreground">Cargando calendario…</p>
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />

          {/* Pacientes: médico y secretaria ven; solo la secretaria crea y edita. */}
          <Route element={<RequireAuth roles={navItem('/patients').roles} />}>
            <Route path="/patients" element={<PatientsPage />} />
            <Route path="/patients/:id" element={<PatientDetailPage />} />
            <Route element={<RequireAuth roles={['secretaria']} />}>
              <Route path="/patients/new" element={<PatientCreatePage />} />
              <Route path="/patients/:id/edit" element={<PatientEditPage />} />
            </Route>
          </Route>

          {/* Historia clínica y consultas: solo el médico (secretaria y admin: 403). */}
          <Route element={<RequireAuth roles={['medico']} />}>
            <Route path="/patients/:id/history/edit" element={<HistoryEditPage />} />
            <Route path="/patients/:id/consultations/new" element={<ConsultationCreatePage />} />
            <Route path="/consultations/:id" element={<ConsultationDetailPage />} />
            <Route path="/consultations/:id/edit" element={<ConsultationEditPage />} />
          </Route>

          {/* Agenda: médico y secretaria ven y cambian estados; solo la secretaria crea y reprograma. */}
          <Route element={<RequireAuth roles={navItem('/appointments').roles} />}>
            <Route
              path="/appointments"
              element={
                <Suspense fallback={<CalendarLoading />}>
                  <AgendaPage />
                </Suspense>
              }
            />
            <Route path="/appointments/list" element={<AppointmentsListPage />} />
            <Route element={<RequireAuth roles={['secretaria']} />}>
              <Route path="/appointments/new" element={<AppointmentCreatePage />} />
              <Route path="/appointments/:id/edit" element={<AppointmentEditPage />} />
            </Route>
          </Route>

          {/* Pagos y cierre de caja: la secretaria gestiona; el admin solo lee (el médico ve el estado en la consulta). */}
          <Route element={<RequireAuth roles={navItem('/payments').roles} />}>
            <Route path="/payments" element={<PaymentsIndex />} />
            <Route path="/payments/cash-closing" element={<CashClosingPage />} />
          </Route>

          {/* Reportes: cualquier rol (solo totales) */}
          <Route path="/reports" element={<DashboardPage />} />
          <Route element={<RequireAuth roles={['admin', 'medico']} />}>
            <Route path="/reports/income" element={<IncomeReportPage />} />
          </Route>
          <Route path="/reports/patients" element={<PatientsReportPage />} />
          <Route path="/reports/appointments" element={<AppointmentsReportPage />} />
          <Route element={<RequireAuth roles={['admin', 'medico']} />}>
            <Route path="/reports/availability" element={<AvailabilityReportPage />} />
          </Route>

          {/* Todos los roles ven; admin y médico gestionan (los botones se ocultan a la secretaria). */}
          <Route element={<RequireAuth roles={navItem('/schedule/hours').roles} />}>
            <Route path="/schedule/hours" element={<HoursPage />} />
            <Route path="/schedule/blocks" element={<BlocksPage />} />
          </Route>

          {/* Tipos de consulta: solo el admin los gestiona; los demás roles solo los eligen al agendar. */}
          <Route element={<RequireAuth roles={navItem('/consultation-types').roles} />}>
            <Route path="/consultation-types" element={<ConsultationTypesPage />} />
          </Route>

          {/* Estado del sistema: verificación rápida para el admin (versión, sesión y avisos). */}
          <Route element={<RequireAuth roles={navItem('/estado').roles} />}>
            <Route path="/estado" element={<EstadoPage />} />
          </Route>

          {/* Auditoría: solo el admin (bitácora de accesos y cambios). */}
          <Route element={<RequireAuth roles={navItem('/audit').roles} />}>
            <Route path="/audit" element={<AuditPage />} />
          </Route>

          {/* Usuarios: solo el admin. */}
          <Route element={<RequireAuth roles={navItem('/users').roles} />}>
            <Route path="/users" element={<UsersPage />} />
            <Route path="/users/new" element={<UserCreatePage />} />
            <Route path="/users/:id/edit" element={<UserEditPage />} />
          </Route>

          {/* Mi perfil: todos los roles (foto y contraseña propias). */}
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}
