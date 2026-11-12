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
**Estado:** Aplicado (2026-11-09, integrado en `main` con `a652495`)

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

## 2026-11-08 - Usuarios: filtros, foto, celular, perfil propio y `PASSWORD_STRICT`
**Estado:** Aplicado (2026-11-09, en `main` con `2b056d2`)

- Qué cambió (lo hizo la sesión del frontend, con autorización del usuario, en la rama `feature/usuarios` del backend):
  - `GET /users`: `IndexUserRequest` con `search` (nombre o email, cada palabra, `whereLike`), `rol`, `activo` (`1`/`0`),
    `sort` (`nombre`, `email`, `rol`, `created_at`, `-` = desc) y `per_page` (1–100). Scope `User::search`.
  - Columna `users.foto` (`text`, nullable) con un data URI. `UserResource` agrega `foto` (también en `/login` y `/me`).
  - `POST|DELETE /users/{user}/photo` (`UserPhotoController`, `UpdateUserPhotoRequest`:
    `file|mimes:png,jpg,jpeg|max:1024|dimensions:max_width=512,max_height=512`). `UserPolicy::updatePhoto`: admin o el
    propio usuario. El SPA recorta y reduce la foto a 256×256 JPEG (≈ 8 KB de data URI en la prueba).
  - `PUT /users/{id}`: cambiar `password` revoca los tokens del usuario; el admin no puede cambiar la suya por aquí
    (`prohibited` → «Cambie su propia contraseña desde «Mi perfil».»).
  - `users.telefono` (`string(10)`, nullable en la tabla; obligatorio en la API): celular `^09\d{8}$`
    (`User::TELEFONO_RULES`, mensaje en `lang/es/validation.php` → `custom.telefono.regex`). En `POST|PUT /users`,
    `UserFactory` y `UserSeeder` (celulares fijos para admin, médico y secretarias).
  - `PUT /me` (`AuthController@updateProfile`, `UpdateProfileRequest`): el propio usuario cambia `nombre` y `telefono`
    (obligatorios); el resto de campos se ignora.
  - `PUT /me/password` (`AuthController@updatePassword`, `UpdatePasswordRequest`): `current_password:sanctum`,
    `confirmed`, `different:current_password`, `Password::defaults()`; revoca los demás tokens.
  - `Password::defaults()` en `AppServiceProvider` según `config('auth.password_strict')` (`PASSWORD_STRICT`, por
    defecto `false` = mín. 8; `true` = mayúscula, minúscula, número y símbolo). Agregado a `.env` y `.env.example`.
  - Tests: `UserControllerTest` (+14), `UserPhotoControllerTest` (10), `AuthControllerTest` (+8). Suite: 496 OK; Pint.
  - `API.md` (Auth y Usuarios) y Bruno (`Users/Subir foto`, `Users/Quitar foto`, `Auth/Cambiar contraseña`,
    `Auth/Actualizar perfil`). Base local regenerada con `php artisan migrate:fresh --seed`.
- Endpoints o datos afectados: `GET /users` (filtros nuevos), `User.foto` y `User.telefono` en todas las respuestas de
  usuario, `POST|DELETE /users/{id}/photo`, `PUT /me` y `PUT /me/password` (nuevos). `POST /users` exige `telefono`
  (incompatible con clientes que no lo envíen). Dos migraciones nuevas.
- Qué debe hacer el backend: revisar el cambio, integrar `feature/usuarios` en `main` cuando el usuario lo apruebe,
  registrarlo en su log de sesión y, en producción, poner `PASSWORD_STRICT=true` (igual que `VITE_PASSWORD_STRICT`).
- Commit relacionado: backend `2b056d2` (rama `feature/usuarios`, sin integrar a `main`). Lo usa el frontend en la
  misma rama.

## 2026-11-11 - `PaymentSeeder`: pagos de prueba ligados a las citas atendidas
**Estado:** Aplicado (2026-11-11, commit backend `bb918cc`)

- Qué cambió (hecho desde el frontend en `../backend`, sin commit): nuevo `database/seeders/PaymentSeeder.php`, que
  `DatabaseSeeder` llama después de `AppointmentSeeder`, que ya no crea pagos. Cobra cada cita atendida con consulta
  (DIU para «Procedimiento menor»), a veces suma ecografía o Papanicolaou, anula errores con motivo real y los vuelve a
  cobrar, deja transferencias pendientes solo de los últimos 3 días (siempre al menos una) y crea cobros sin cita (Papanicolaou,
  ecografías) en cada día laborable de la última semana, dentro de los turnos y, hoy, solo antes de la hora actual. Se
  puede repetir sin duplicar, y si la tabla estaba vacía numera los recibos en orden cronológico. Tests en
  `DatabaseSeederTest` (574 pasan).
- Endpoints o datos afectados: ninguno del contrato; solo datos de desarrollo. En la BD `tesis` se vació `payments` y se
  corrió `PaymentSeeder` (72 pagos).
- Qué debe hacer el backend: revisar y hacer commit de `PaymentSeeder.php`, `AppointmentSeeder.php`,
  `DatabaseSeeder.php` y `tests/Feature/DatabaseSeederTest.php`.
- Commit relacionado: ninguno (backend sin commit).

## 2026-11-11 - Reportes, dashboard, cierre de caja con foto y PDF, y objetos de PostgreSQL
**Estado:** Aplicado (2026-11-11, commit backend `9b04334`)

- Qué cambió (hecho desde el frontend en `../backend`, sin commit), según la opción A de la recomendación del mismo día:
  - Migraciones `create_cash_closings_table` y `create_report_functions_and_payments_trigger`: funciones
    `fn_ingresos_por_periodo`, `fn_citas_por_estado` y `fn_resumen_dashboard`, trigger `trg_pagos_inmutables` y
    procedimiento `sp_cerrar_caja(fecha, usuario, cerrado_en)`. La tabla de la foto se llama `cash_closings` (tablas en
    inglés, como el resto), no `cierres_caja`. Laravel los llama desde `App\Services\ReportFunctions`.
  - `CashClosingController` (`show`, `store`, `pdf`), `ReportController`, `DashboardController`, `CashClosing` + factory,
    `CloseCashRequest`, `PaymentsReportRequest`, `PaymentPolicy::closeCash` y las vistas `reports/*.blade.php`.
  - `PaymentSeeder::renumberReceipts` desactiva el trigger solo mientras renumera los recibos de prueba.
  - Tests: `CashClosingTest` (ampliado), `ReportControllerTest`, `DashboardControllerTest` y `DatabaseObjectsTest`;
    599 pasan. `API.md`, Bruno (`Payments/Cerrar caja`, `Payments/Cierre de caja PDF`, carpeta `Reports`) y `TITULACION.md`.
- Endpoints o datos afectados: `GET /cash-closing` agrega `cierre`; nuevos `POST /cash-closing`, `GET /cash-closing/pdf`,
  `GET /reports/payments`, `GET /reports/payments/pdf` y `GET /dashboard`. En la BD `tesis` se migró y se cerró la caja del
  10/11/2026 como prueba.
- Supuesto: el reporte de ingresos y el dashboard los ven los tres roles (solo totales); cerrar caja solo la secretaria.
- Qué debe hacer el backend: revisar y hacer commit (puede ir junto con el `PaymentSeeder` de la entrada anterior).
- Después: `GET /reports/payments/pdf` acepta `sin_vacios=1` (omite los días o meses sin movimientos); el frontend lo
  envía según el interruptor «Ocultar días sin movimientos».
- Commit relacionado: frontend `01baae7`, `8b93305` y el de la tabla del reporte; backend `bb918cc` y `9b04334`.


## 2026-11-12 - Disponibilidad de la agenda (rangos de PostgreSQL) y `citas_afectadas` en los bloqueos
**Estado:** Aplicado (2026-11-12, commit backend `c9f6f23`)

- Qué cambió (hecho desde el frontend en `../backend`, con autorización del usuario): funciones `fn_horas`,
  `fn_disponibilidad_por_dia` y `fn_horas_de_bloqueo` (multirangos), trigger `trg_bloqueo_citas_afectadas` con la
  columna `schedule_blocks.citas_afectadas`, `GET /reports/availability` y su PDF (admin y médico), más historial en
  `AbsenceSeeder`. Tests en `AvailabilityReportTest`; 606 pasan.
- Endpoints o datos afectados: nuevos `GET /reports/availability` y `/reports/availability/pdf`; ninguno existente cambia.
- Qué debe hacer el backend: nada; ya tiene commit. Si cambia la regla de citas afectadas en `AgendaService`, mantener
  igual el trigger (programadas dentro del rango y de las horas del bloqueo).
- Commit relacionado: backend `c9f6f23`; frontend «Agrega la disponibilidad de la agenda y el resumen del admin».
