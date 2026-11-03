# Cambios para el backend

Cambios ya hechos que afectan al backend.
Formato y estados: ver "Coordinación con el backend" en `CLAUDE.md`.

## 2026-11-03 - Orden y filtros por columna en el listado de pacientes
**Estado:** Aplicado (2026-11-03, commit backend `5506e59`)

- Qué cambió:
  - Se modificó el backend desde la sesión del frontend, con aprobación del usuario, para que la tabla
    de pacientes ordene y filtre en el servidor sobre todos los registros.
  - `IndexPatientRequest`: nuevas reglas `sort`, `numero_historia`, `cedula`, `estado_civil`; constante
    `SORTABLE` y métodos `sortColumn()` / `sortDirection()`.
  - `PatientController::index`: filtros parciales (`whereLike`, comodines escapados) para `numero_historia`
    y `cedula`, exacto para `estado_civil`, combinables con `search`; orden pedido y luego apellidos,
    nombres e id como desempate.
  - 9 tests nuevos en `PatientControllerTest` (orden asc/desc, `sort` no permitido → 422, filtros,
    filtro combinado con `search`, `estado_civil` inválido → 422). Suite completa: 206 tests OK; Pint sin cambios.
  - `API.md` actualizado (sección Pacientes y fecha de revisión).
- Endpoints o datos afectados:
  - `GET /patients?search=&numero_historia=&cedula=&estado_civil=&sort=&page=&per_page=`
  - `sort` ∈ `numero_historia`, `apellidos`, `cedula`, `fecha_nacimiento`, `created_at`; con `-` delante es
    descendente. Sin `sort` se mantiene el orden anterior (apellidos, nombres).
  - El frontend (`features/patients/PatientsPage.tsx`, DataTable) ya envía estos parámetros.
- Qué debe hacer el backend:
  - Nada que implementar: el cambio ya está aplicado. Revisarlo y tenerlo en cuenta en el log de sesión del backend.
  - Si se cambia el nombre o el formato de estos parámetros, avisar en `cambios-para-frontend.md`.
- Commit relacionado: backend `5506e59` (usa los parámetros: frontend `dea56ea`).
