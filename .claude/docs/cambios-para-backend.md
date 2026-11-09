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

## 2026-11-08 - Control prenatal guardado junto con la consulta (`control_prenatal`)
**Estado:** Pendiente

- Qué cambió (lo hizo la sesión del frontend, con autorización del usuario, en la rama `feature/embarazos` del backend):
  - `StoreConsultationRequest`: campo opcional `control_prenatal` con las reglas de
    `StorePrenatalControlRequest::measurementRules()` (prefijo `control_prenatal.`); exige un embarazo `en_curso`
    (`ongoingPregnancy()`) y valida presión y fecha dentro del embarazo.
  - `StorePrenatalControlRequest::validatePressure` y `validateDateWithinPregnancy` aceptan un prefijo o clave de error
    (por defecto, el comportamiento anterior).
  - `ConsultationController@store` crea el control en la misma transacción; `store`, `show` y `update` cargan
    `prenatalControl`; `ConsultationResource` agrega `control_prenatal`.
  - 8 tests nuevos en `ConsultationControllerTest` (describe «prenatal control»). Suite: 459 tests OK; Pint aplicado.
  - `API.md` (sección Consultas) y Bruno (`Consultations/Crear consulta con control prenatal.bru`).
- Endpoints o datos afectados: `POST /consultations` (nuevo campo opcional), `GET|PUT /consultations/{id}` (nuevo
  campo `control_prenatal` en la respuesta). Sin cambios incompatibles.
- Qué debe hacer el backend: revisar el cambio, integrar la rama `feature/embarazos` en `main` cuando el usuario lo
  apruebe y registrarlo en su log de sesión.
- Commit relacionado: backend `6de3fb5` y `232a8ae` (revisión: control vacío → 422, embarazo memoizado; 462 tests OK). Lo usa el frontend en `f9b73bb` y `4c502a5`.
