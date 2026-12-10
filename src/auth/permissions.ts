import type { Consultation } from '@/types/clinical'
import type { Rol, User } from '@/types/user'

/**
 * Acciones permitidas por rol (tabla de permisos de API.md).
 * Sirve para ocultar botones; el backend igual valida.
 */
export const can = {
  /** Crear, editar y eliminar pacientes. */
  managePatients: (rol: Rol | undefined) => rol === 'secretaria',
  /** Crear y reprogramar citas (incluido arrastrarlas en el calendario). */
  manageAppointments: (rol: Rol | undefined) => rol === 'secretaria',
  /** Marcar una cita como atendida, no asistió o cancelada. */
  changeAppointmentStatus: (rol: Rol | undefined) => rol === 'secretaria' || rol === 'medico',
  /** Ver las citas afectadas de un bloqueo (admin: 403). */
  viewBlockAppointments: (rol: Rol | undefined) => rol === 'medico' || rol === 'secretaria',
  /** Crear, editar y eliminar turnos y días no laborables (la secretaria solo ve). */
  manageSchedule: (rol: Rol | undefined) => rol === 'admin' || rol === 'medico',
  /** Registrar pagos, confirmar transferencias y anular (el admin solo los ve). */
  managePayments: (rol: Rol | undefined) => rol === 'secretaria',
  /** Lista de pagos, recibos y detalle de pagos del cierre de caja (admin: 403, solo totales). */
  viewPaymentList: (rol: Rol | undefined) => rol === 'secretaria',
  /** Cerrar la caja del día (guardar la foto de sus totales). */
  closeCash: (rol: Rol | undefined) => rol === 'secretaria',
  /** Reporte de ingresos y resumen con montos (secretaria: 403). */
  viewIncome: (rol: Rol | undefined) => rol === 'admin' || rol === 'medico',
  /** Reporte de disponibilidad de la agenda (ausencias y cierres). */
  viewAvailability: (rol: Rol | undefined) => rol === 'admin' || rol === 'medico',
  /** Ver historia clínica y consultas (secretaria y admin: 403). */
  viewClinical: (rol: Rol | undefined) => rol === 'medico',
  /** Editar la historia y registrar consultas: médico y paciente activo (eliminado = solo lectura). */
  editClinical: (rol: Rol | undefined, patient: { deleted_at: string | null } | undefined) =>
    rol === 'medico' && !!patient && !patient.deleted_at,
  /** Corregir una consulta: solo el médico autor y con el paciente activo. */
  editConsultation: (user: User | null | undefined, consulta: Consultation) =>
    user?.rol === 'medico' && consulta.medico.id === user.id && !consulta.patient.deleted_at,
}
