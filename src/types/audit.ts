/** Entrada de la bitácora (`GET /audit-logs`): qué campos cambiaron, nunca sus valores (API.md › Bitácora). */
export interface AuditLogEntry {
  id: number
  accion: 'login' | 'login_fallido' | 'logout' | 'ver' | 'crear' | 'actualizar'
  usuario: { id: number; nombre: string } | null
  registro: { tipo: string; id: number } | null
  campos_cambiados: string[]
  ip: string | null
  user_agent: string | null
  created_at: string
}

/** Acciones que admite el filtro, con su etiqueta en español. */
export const AUDIT_ACCIONES: Record<AuditLogEntry['accion'], string> = {
  login: 'Inicio de sesión',
  login_fallido: 'Inicio fallido',
  logout: 'Cierre de sesión',
  ver: 'Lectura',
  crear: 'Alta',
  actualizar: 'Cambio',
}

/** Clases de los registros auditados (nombre completo, como lo devuelve la API) con su etiqueta. */
export const AUDIT_REGISTROS: Record<string, string> = {
  'App\\Models\\Patient': 'Paciente',
  'App\\Models\\MedicalHistory': 'Historia clínica',
  'App\\Models\\Consultation': 'Consulta',
  'App\\Models\\Pregnancy': 'Embarazo',
  'App\\Models\\PrenatalControl': 'Control prenatal',
  'App\\Models\\User': 'Usuario',
}
