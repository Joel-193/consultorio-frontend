# Recomendaciones para el backend

Problemas, sugerencias y decisiones pendientes detectados desde el frontend.
Formato y estados: ver "Coordinación con el backend" en `CLAUDE.md`.

## 2026-11-02 - Cédula ocupada por pacientes eliminados (soft delete)
**Estado:** Aplicado (2026-11-03, commit backend `b3056b8`)
**Detectado en:** módulo Pacientes del frontend (alta y eliminación de pacientes)

### Problema
- `DELETE /patients/{id}` hace soft delete (`deleted_at`), pero la cédula sigue ocupada.
- `StorePatientRequest` usa `Rule::unique('patients')`, que también cuenta los pacientes eliminados.
- Además, la migración de `patients` define `cedula` con índice `unique()` en la base de datos.
- Resultado: si la secretaria elimina un paciente y luego quiere registrarlo de nuevo, recibe 422
  "Ya existe un paciente registrado con esta cédula.", aunque el paciente no aparezca en ningún
  listado ni búsqueda. No hay forma de recuperarlo desde la API.
- Lo mismo aplica a `numero_historia`, que también es único.

### Opciones
1. **Restaurar al paciente eliminado (recomendada).**
   - Ventajas: una persona = una cédula = una historia clínica; se conserva el historial
     (LOPDP; los registros clínicos no se borran).
   - Cómo: al crear con una cédula que pertenece a un paciente eliminado, responder 422 con un
     mensaje claro (p. ej. "Esta cédula pertenece a un paciente eliminado.") y exponer
     `POST /patients/{id}/restore` (solo secretaria) para reactivarlo.
   - Alternativa dentro de esta opción: que `GET /patients?search=` permita `?trashed=only`
     para encontrar al paciente eliminado.
   - Desventaja: requiere un endpoint nuevo y su botón en el frontend.
2. **Permitir un registro nuevo con la misma cédula.**
   - Cómo: cambiar la regla a `Rule::unique('patients')->withoutTrashed()` **y** reemplazar el
     índice único por uno parcial en PostgreSQL: `UNIQUE (cedula) WHERE deleted_at IS NULL`.
     Si solo se cambia la regla, el índice provoca un error 500.
   - Ventaja: no requiere endpoint nuevo.
   - Desventaja: la misma persona quedaría con dos historias clínicas separadas.

Se recomienda la opción 1 porque mantiene una sola historia clínica por persona.

### Al implementarlo
- Tests: eliminar → volver a registrar (o restaurar) → listar.
- Actualizar `API.md` (nuevo endpoint o cambio de regla) para que el frontend agregue el botón.

## 2026-11-03 - Listado de citas: orden y búsqueda de paciente por texto
**Estado:** Aplicado (2026-11-03, commit backend `bd70815`)
**Detectado en:** Agenda del frontend, listado de citas (RF17, `/appointments/list`)

### Problema
- `GET /appointments` siempre ordena por `fecha` y `hora` de forma ascendente y no acepta `sort`.
  Sin filtros, la primera página muestra las citas más antiguas; para ver las próximas o las más
  recientes hay que filtrar por fecha o ir a la última página. Las columnas del DataTable quedan
  sin orden, porque el frontend no lo simula.
- El filtro por paciente solo existe como `patient_id`. El frontend busca primero al paciente
  (`GET /patients?search=`) y luego filtra. Funciona, pero no se puede escribir directamente
  el nombre o la cédula en el listado.

### Opciones
1. **Agregar `sort` (recomendada) y, opcionalmente, `search`.**
   - `sort` con lista blanca, igual que en pacientes: `fecha` (con `hora` como desempate), `-fecha`, `estado`.
   - `search`: buscar por palabra en nombres, apellidos y cédula del paciente (misma lógica que `GET /patients`).
   - Ventajas: el listado puede mostrar primero las citas recientes y ordenar por columna; búsqueda en un paso.
   - Desventajas: más parámetros que validar y probar.
2. **Dejarlo como está.**
   - Ventaja: no hay cambios. El listado ya cumple el RF17 (filtrar por fecha, paciente y estado).
   - Desventaja: el orden fijo es poco práctico cuando hay muchas citas.

Se recomienda la opción 1 solo con `sort`. `search` es opcional porque el selector de paciente ya cubre el caso.

### Al implementarlo
- `IndexAppointmentRequest`: validar `sort` (y `search` si se agrega).
- Tests: orden ascendente y descendente, valor de `sort` no permitido (422).
- Actualizar `API.md`. El frontend activará `enableSorting` en las columnas admitidas.

## 2026-11-03 - Fechas en formato `yyyy-MM-dd` dentro de mensajes de error
**Estado:** Aplicado (2026-11-03, commit backend `57725f7`)
**Detectado en:** Agenda del frontend (mover una cita a un horario ocupado)

### Problema
- Al reprogramar a un horario ocupado, la API responde 422 con el mensaje
  "Ya existe una cita el 2026-11-05 a las 10:00.". El frontend lo muestra tal cual en un toast.
- En la interfaz las fechas se muestran como `dd/MM/yyyy`. Es posible que otros mensajes de
  `AgendaService` (bloqueos, días sin atención) también usen `yyyy-MM-dd`.

### Opciones
1. **Formatear las fechas de los mensajes como `dd/MM/yyyy` (recomendada).**
   - Ventaja: mensajes coherentes con el resto de la interfaz, sin lógica extra en el frontend.
   - Desventaja: hay que revisar y ajustar los tests que comparan el texto de los mensajes.
2. **Que el frontend reescriba las fechas dentro de los mensajes.**
   - Desventaja: frágil, porque depende del texto exacto de cada mensaje.

### Al implementarlo
- Revisar los mensajes de `AgendaService` y de los FormRequests de citas y bloqueos.
- Actualizar los tests que comparan mensajes.

## 2026-11-03 - Verificar la cédula antes de completar el alta de paciente
**Estado:** Aplicado (2026-11-03, commit backend `e0d4c6d`)
**Detectado en:** módulo Pacientes del frontend (alta de paciente / "Restaurar paciente")

### Problema
- Hoy la API solo informa que una cédula pertenece a un paciente eliminado en el 422 de `POST /patients`.
- Por eso "Restaurar paciente" aparece recién después de que la secretaria llena todos los campos obligatorios,
  aunque esos datos no se usan al restaurar (se restaura el registro existente).
- Resultado: trabajo perdido y una experiencia confusa en un caso frecuente (paciente que vuelve).

### Opciones
1. **Endpoint de verificación solo para secretaria (recomendada):** `GET /patients/check-cedula?cedula=...`.
   - Respuesta sugerida: `{ "data": { "estado": "disponible" | "activo" | "eliminado", "patient_id"?: number } }`.
     `patient_id` solo si está eliminado y el usuario puede restaurarlo (misma regla que el 422 actual).
   - Debe validar el formato de la cédula (422 con `errors.cedula`), tener límite de solicitudes (`throttle`)
     y **no** devolver datos personales (ni nombre ni historia), para no exponer quién es el paciente.
   - `POST /patients` mantiene todas sus validaciones actuales (incluido el 422 con `codigo: "paciente_eliminado"`).
   - Ventajas: el aviso aparece de inmediato; el contrato es pequeño y no cambia el alta.
   - Desventajas: un endpoint más; permite saber si una cédula está registrada (mitigado: solo secretaria,
     throttle y sin datos personales).
2. **Sin cambios en el backend:** que el formulario pida primero la cédula sola y luego el resto.
   - Ventaja: no requiere backend. Desventaja: igual necesita enviar un `POST` completo para saber el estado.
     No resuelve el problema.

Se recomienda la opción 1.

### Al implementarlo
- Ruta, FormRequest (formato de cédula) y Policy (solo secretaria; 403 médico/admin); `throttle` en la ruta.
- Tests: disponible, activo, eliminado con y sin permiso de restaurar, formato inválido (422), 403 y 429.
- Documentar en `API.md` y avisar en `cambios-para-frontend.md`. El frontend consultará al salir del campo cédula
  y mostrará el aviso de inmediato (el 422 de `POST /patients` sigue como respaldo).

## 2026-11-03 - Ficha de pacientes eliminados para el médico
**Estado:** Aplicado (2026-11-03, commit backend `e0d4c6d`)
**Detectado en:** diseño de Historia clínica + Consultas (paso 4 del frontend)

### Problema
- `GET /patients/{id}` responde 404 si el paciente está eliminado. En cambio, `GET /patients/{id}/history` y
  `GET /patients/{id}/consultations` sí responden 200 al médico.
- Así, el médico puede leer la historia clínica de un paciente eliminado (por ejemplo, desde una cita), pero no
  tiene de dónde sacar el nombre, la cédula ni el n.º de historia para el encabezado. Si no hay consultas, la
  pantalla no tiene ningún dato del paciente.
- Pasar el paciente desde la cita no sirve: se pierde al recargar o al abrir un enlace directo.

### Opciones
1. **`GET /patients/{id}` devuelve también al paciente eliminado (con `deleted_at`) cuando quien consulta es médico
   (recomendada).**
   - Secretaria y admin siguen como hoy (404 para eliminados; el admin, 403).
   - `GET /patients` (listado) no cambia: nunca lista eliminados.
   - Ventajas: un solo origen de datos para la ficha; el frontend muestra "Paciente eliminado" y deja todo en
     solo lectura; los enlaces directos funcionan.
   - Desventaja: el resultado depende del rol (hay que documentarlo y cubrirlo con tests).
2. **Incluir un resumen del paciente en `GET /patients/{id}/history`.**
   - Ventaja: no toca la ficha. Desventaja: mezcla datos de dos recursos y la ficha seguiría con 404 para el médico.

Se recomienda la opción 1: es el cambio más pequeño y deja la ficha como la única entrada.

### Al implementarlo
- `PatientController@show` (o el binding de la ruta): `withTrashed()` solo si `user.rol === 'medico'`.
- Tests: médico ve eliminado (200, `deleted_at` ≠ null); secretaria → 404; admin → 403; listado sin cambios.
- `PUT`/`DELETE` y `PUT /patients/{id}/history` siguen igual para eliminados.
- Actualizar `API.md` (nota de `deleted_at` en Pacientes) y avisar en `cambios-para-frontend.md`. El frontend
  mostrará el enlace "Ver ficha del paciente" en las citas de pacientes eliminados solo al médico.

## 2026-11-03 - `consultation_id` en Appointment (solo médico)
**Estado:** Aplicado (2026-11-03, commit backend `e0d4c6d`)
**Detectado en:** diseño de Historia clínica + Consultas (paso 4 del frontend)

### Problema
- `Appointment` no indica si la cita ya tiene una consulta registrada.
- En el detalle de la cita, el frontend no sabe si mostrar "Registrar consulta" o "Ver consulta". En una cita
  `atendida` con consulta, "Registrar consulta" termina en 422 ("Esta cita ya tiene una consulta registrada.").
- Consultar `GET /consultations?patient_id=&from=&to=` por cada cita agrega una llamada por cita (y en el
  calendario, una por evento abierto).

### Opciones
1. **Agregar `consultation_id` (`number | null`) a `Appointment` solo cuando quien consulta es médico
   (recomendada).**
   - En `GET /appointments`, `GET /appointments/{id}` y `GET /appointments/agenda`.
   - Para secretaria y admin el campo se omite, porque no deben ver contenido clínico.
   - Ventajas: el frontend decide el botón sin llamadas extra. Desventaja: hay que cargar la relación
     (`withExists`/`with` para evitar N+1).
2. **Endpoint `GET /appointments/{id}/consultation`.**
   - Desventaja: igual es una llamada extra por cita.

Se recomienda la opción 1.

### Al implementarlo
- Relación `Appointment::consultation()` (hasOne) y eager loading en los tres endpoints; en `AppointmentResource`,
  `consultation_id` con `$this->when($request->user()->rol === 'medico', ...)`.
- Tests: médico recibe el id o `null`; secretaria no recibe el campo; sin N+1 en la agenda.
- Actualizar `API.md` (Appointment) y avisar en `cambios-para-frontend.md`.

## 2026-11-06 - `citas_afectadas` envía al admin datos de pacientes y citas
**Estado:** Aplicado (2026-11-06, commit backend `be5154a`)
**Detectado en:** Días no laborables (RF27)

### Problema
`POST` y `PUT /schedule/blocks` devuelven `citas_afectadas` con el `AppointmentResource` completo: `motivo`, `observaciones`
y el `patient` con cédula, teléfono, correo y dirección. El admin puede crear bloqueos, pero la tabla de permisos de
`API.md` no le da acceso a Citas ni a Pacientes (403). El frontend le mostrará solo fecha y hora, pero los datos siguen
llegando a su navegador y pueden verse en la pestaña de red.

### Opciones
- **A (recomendada): para el admin, enviar solo `id`, `fecha` y `hora`.** Respeta la tabla de permisos y mantiene el aviso.
  Desventaja: la forma de `citas_afectadas` cambia según el rol.
- **B: enviar a todos los roles solo `id`, `fecha`, `hora` y `patient.nombre_completo`.** Respuesta más simple y con menos
  datos. Desventaja: el admin seguiría recibiendo el nombre, y el frontend del médico también usa ese campo.
- **C: mantenerlo y documentar la excepción.** No requiere cambios. Desventaja: el admin sigue recibiendo datos personales
  y el motivo de la cita.

### Al implementarlo
Filtrar por rol en `ScheduleBlockController::withAffectedAppointments`, agregar tests por rol y actualizar `API.md`. El
frontend no debería necesitar cambios con A, porque ya reduce cada cita a `id`, `fecha` y `hora` para el admin.

## 2026-11-06 - Editar o eliminar un turno no informa qué citas quedan fuera del horario
**Estado:** Aplicado (2026-11-06, commit backend `7eaf70f`)
**Detectado en:** Horario de atención (RF26)

### Problema
`PUT` y `DELETE /schedule/hours/{id}` no devuelven las citas programadas que quedan fuera del nuevo horario. Admin y médico
pueden cerrar un turno con citas agendadas sin saberlo, y la paciente puede llegar a una hora sin atención. El frontend no
puede calcularlo bien: al admin la agenda le da 403 y la agenda abarca como máximo 62 días. Por ahora, la confirmación pide
revisar la Agenda.

### Opciones
- **A (recomendada): devolver `citas_afectadas` en `PUT` y `DELETE`, como en los bloqueos.** Mantiene el mismo patrón.
  Desventaja: `DELETE` pasaría de 204 a 200 con body.
- **B: agregar un endpoint de vista previa antes de guardar.** Permite avisar antes de confirmar. Desventaja: más código
  para una acción poco frecuente.
- **C: dejarlo así.** Sin cambios. Desventaja: depende de que el usuario revise la Agenda.

### Al implementarlo
Reutilizar la lógica de `AgendaService`, aplicar el mismo filtrado por rol de la recomendación anterior, agregar tests y
actualizar `API.md`. El frontend mostraría el aviso que ya existe para los bloqueos.

## 2026-11-06 - Consultar las citas afectadas de un bloqueo ya guardado
**Estado:** Aplicado (2026-11-06, commit backend `0ee5dc0`)
**Detectado en:** Días no laborables, citas por reprogramar (RF27)

### Problema
`citas_afectadas` solo llega a quien guarda el bloqueo, y quien reprograma es la secretaria, que no puede guardarlo. Para
mostrarle las citas pendientes, el frontend pide la agenda de los próximos 62 días y repite la regla de
`AgendaService::affectedAppointments`. Si esa regla cambia, ambos lados pueden dejar de coincidir, y los bloqueos a más de
62 días aparecen como «sin revisar».

### Opciones
- **A (recomendada): agregar `GET /schedule/blocks/{id}/affected-appointments` para secretaria y médico.** Sin límite de
  fechas y con la regla en un solo lugar. Desventaja: una llamada por bloqueo, salvo que se desplieguen bajo demanda.
- **B: agregar `citas_afectadas_count` al listado de bloqueos.** Una sola llamada para los contadores. Desventaja: agrega
  consultas al listado y hace falta otra llamada para ver la lista.
- **C: dejarlo así.** Sin cambios, y funciona para los próximos 62 días. Desventaja: mantiene la regla duplicada y el límite.

### Al implementarlo
Reutilizar `affectedAppointments`, definir permisos por rol, agregar tests y actualizar `API.md`. El frontend reemplazaría
`pendingForBlock` y `useUpcomingAgenda`.

## 2026-11-06 - La secretaria no tiene una lista de citas que quedaron fuera del horario
**Estado:** Pendiente
**Detectado en:** Horario de atención (RF26)
**Prioridad:** el usuario decidió revisarla después del módulo de Embarazos.

### Problema
Al editar o eliminar un turno, `citas_afectadas` solo llega a quien hace el cambio (admin o médico), en un aviso que
desaparece al cerrarse. Solo la secretaria puede reprogramar, y no tiene dónde consultar esas citas: en los bloqueos existe
`affected-appointments`, pero el turno ya cambió y nada lo registra. El aviso le pide a quien hizo el cambio que le avise
fuera del sistema. Si no lo hace, una paciente puede llegar a una hora sin atención.

### Opciones
- **A (recomendada): agregar `GET /appointments/out-of-hours` para secretaria y médico**, con las citas `programada` y no
  terminadas que no caben en el horario actual. Sale del estado actual, así que no hace falta guardar nada nuevo.
  Desventaja: otro endpoint y una lista más en el frontend.
- **B: filtro `fuera_de_horario=1` en `GET /appointments`.** Reutiliza el listado y su paginación. Desventaja: la condición
  es más costosa de expresar como filtro.
- **C: dejarlo así.** Sin cambios. Desventaja: depende de que alguien avise a la secretaria.

### Al implementarlo
Reutilizar la regla de `appointmentsLeftOutOfHours`, agregar tests por rol y actualizar `API.md`. El frontend mostraría la
lista en Horario de atención, con «Reprogramar» para la secretaria.

## 2026-11-06 - Incluir el conteo de citas afectadas en la lista de bloqueos
**Estado:** Pendiente
**Detectado en:** Días no laborables, citas por reprogramar (RF27)

### Problema
La pantalla muestra «N citas por reprogramar» en cada bloqueo. Para saber N, secretaria y médico hacen una llamada a
`GET /schedule/blocks/{id}/affected-appointments` por cada bloqueo actual o futuro, aunque no abran ninguna lista. Hoy son
pocos, pero el número de llamadas crece con cada bloqueo registrado y cada refresco al volver a la pestaña.

### Opciones
- **A (recomendada): agregar `citas_afectadas_count` a cada bloqueo de `GET /schedule/blocks`, solo para médico y secretaria.**
  Una sola llamada para los contadores, y el endpoint actual queda para ver la lista al desplegarla. Desventaja: la regla por
  horas depende de la duración de la cita, así que hay que cuidar no hacer una consulta por bloqueo en el servidor.
- **B: incluir las citas completas en la lista.** Evita la segunda llamada. Desventaja: respuesta mucho más grande, con datos
  de pacientes que casi nunca se abren.
- **C: dejarlo así.** Sin cambios y suficiente con pocos bloqueos. Desventaja: el costo crece con los bloqueos.

### Al implementarlo
Omitir el campo para el admin (no tiene acceso a Citas), reutilizar la regla de `affectedAppointments`, agregar tests de
conteo por rol y actualizar `API.md`. El frontend usaría el conteo y pediría `affected-appointments` solo al desplegar.
