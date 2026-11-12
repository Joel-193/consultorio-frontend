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
**Estado:** Aplicado (2026-11-07, commit backend `602bb07`: `GET /appointments/to-reschedule`, que también incluye las citas dentro de bloqueos)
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
**Estado:** Aplicado (2026-11-08, commit backend `d95f306`: `citas_por_reprogramar` en `GET /schedule/blocks` para médico y secretaria; el frontend pide el detalle solo al desplegar, `605c1d7`)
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

## 2026-11-07 - Mensaje en inglés cuando la API responde 404
**Estado:** Aplicado (2026-11-08, commit backend `0305523`)
**Detectado en:** Horario y Días no laborables, revisión final

### Problema
Según `bootstrap/app.php`, el 404 de un modelo no se personaliza, por lo que su `message` sería del tipo
`No query results for model [App\Models\ScheduleBlock] 1`. No se comprobó contra el backend en ejecución. El frontend ya lo
reemplaza en los paneles de turnos, bloqueos y citas con «Este registro ya no existe.». En las demás pantallas, como eliminar
un paciente o guardar una página de formulario, el toast global mostraría ese texto en inglés con el nombre interno del modelo.

### Opciones
- **A (recomendada): responder en español en `withExceptions`, con un mensaje genérico para todo 404 de la API.** Lo corrige en
  un solo lugar y deja de exponer nombres de clases. Desventaja: los tests que comparen el texto actual deben cambiar.
- **B: traducir solo en el frontend.** Sin cambios en el backend. Desventaja: el cliente reemplaza el `message` de cualquier
  404, incluidos los que sí tengan un texto útil.
- **C: dejarlo así.** Sin costo y poco frecuente con pocos usuarios. Desventaja: incumple la interfaz en español.

### Al implementarlo
Agregar un test de una ruta inexistente y de un modelo inexistente, y documentar el mensaje en `API.md`. El frontend puede
mantener su mensaje en los paneles.

## 2026-11-07 - Las notificaciones crecen sin límite
**Estado:** Aplicado (2026-11-08, commit backend `192f1ec`)
**Detectado en:** Notificaciones de cambios de horario

### Problema
`notifications` y `notification_recipients` no se depuran. Con pocos cambios de horario al año el volumen es bajo, pero las
leídas antiguas se quedan para siempre y guardan nombres de pacientes en `datos` (LOPDP: conservar solo lo necesario).

### Opciones
- **A (recomendada): tarea programada que borre las notificaciones con más de 90 días**, como la purga diaria de tokens.
  Sencilla y limita los datos personales guardados. Desventaja: se pierde el historial antiguo, que no se usa en ninguna pantalla.
- **B: guardar solo los ids de las citas y armar los nombres al listar.** No duplica datos personales. Desventaja: si la cita
  o el paciente cambian, la notificación ya no refleja lo que se avisó.
- **C: dejarlo así.** Sin costo por ahora.

### Al implementarlo
Comando o `Schedule::call` en `routes/console.php`, test que borre solo las antiguas y nota en `API.md`.

## 2026-11-08 - Un embarazo nuevo puede superponerse con uno anterior
**Estado:** Aplicado (2026-11-09, commits backend `2b3b483`, `dc3800f`, `a987c83`: cierre con motivo y fecha, sin cruces por fecha de cierre y FUM + 4 semanas solo como respaldo, aviso al médico tras 44 semanas)
**Detectado en:** Embarazos (verificación en el navegador)

### Problema
Al finalizar un embarazo con FUM 27/06/2026 se pudo registrar otro con FUM 01/09/2026 para la misma paciente. Solo se
valida que haya un único embarazo `en_curso`, no que las fechas sean posibles: la FUM nueva cae dentro del embarazo
anterior. Con un error de tipeo en la FUM, la ficha mostraría dos embarazos simultáneos y semanas incoherentes.

### Opciones
- **A (recomendada): 422 en `errors.fum` si la FUM nueva (o corregida) es anterior a la FUM del embarazo previo más
  reciente + un mínimo razonable (p. ej. 4 semanas).** Simple y evita los casos absurdos. Desventaja: no conoce la fecha
  real del parto, porque el embarazo no guarda fecha de finalización.
- B: agregar `fecha_fin` al finalizar y validar contra ella. Más exacto. Desventaja: migración y un campo más en el
  formulario de finalizar.
- C: dejarlo así y confiar en el médico.

### Al implementarlo
Regla en `StorePregnancyRequest` y `UpdatePregnancyRequest`, tests de superposición y nota en `API.md`. El frontend ya
muestra los 422 de `fum` bajo el campo.

## 2026-11-08 - Los controles del seeder tienen alturas uterinas incoherentes
**Estado:** Aplicado (2026-11-09, commit backend `b09b00b`)
**Detectado en:** Embarazos (datos de prueba)

### Problema
En `tesis_seed`, la paciente HC-000009 tiene un control en la semana 8 con altura uterina de 27 cm y otro en la semana
13 con 12,2 cm. La AU suele acompañar a las semanas (≈ semanas ± 2 cm desde la semana 20) y no se palpa antes de la
semana 12. En la demo de la tesis, la tabla se ve poco creíble.

### Opciones
- **A (recomendada): en `PrenatalControlFactory`, AU `null` antes de la semana 12 y `semanas ± 2` después.** Pocas líneas.
- B: dejarlo así: son datos ficticios.

### Al implementarlo
Ajustar la factory y, si el seeder la usa con valores fijos, el seeder. Correr `DatabaseSeederTest`.

## 2026-11-08 - `POST /pregnancies/{id}/controls` acepta un control vacío
**Estado:** Aplicado (2026-11-09, commit backend `b09b00b`; error en `errors.control`)
**Detectado en:** Embarazos (revisión de la rama)

### Problema
`POST /consultations` ya rechaza un `control_prenatal` vacío o con todo nulo (backend `232a8ae`), pero el endpoint
propio de controles sigue creando una fila sin ningún dato. El frontend lo bloquea en «Registrar control prenatal», pero
la API no. Un control vacío aparece en la tabla como una fila de guiones y suma en `controles_count`.

### Opciones
- **A (recomendada): reutilizar `StorePrenatalControlRequest::hasAnyMeasurement()` en su `after()`** → 422 en
  `control_prenatal`/general «Ingrese al menos un dato del control prenatal.». Una línea y la misma regla en los dos caminos.
- B: dejarlo así.

### Al implementarlo
Test en `PrenatalControlControllerTest` (POST sin datos → 422) y nota en `API.md`. Revisar que ningún test existente
envíe un control vacío.

## 2026-11-08 - `PUT /me/password` no tiene límite de intentos
**Estado:** Aplicado (2026-11-09, commit backend `b09b00b`; `throttle:6,1`)
**Detectado en:** Usuarios y Mi perfil (revisión de la rama `feature/usuarios`)

### Problema
Quien tenga un token robado (p. ej. una sesión abierta en una PC compartida) puede probar contraseñas actuales sin
límite en `PUT /me/password`. Si acierta, cambia la clave y cierra las demás sesiones: el dueño pierde el acceso.

### Opciones
- **A (recomendada): `->middleware('throttle:6,1')` en la ruta** (o un limitador `password` por usuario como el de
  login). Una línea; 429 tras 6 intentos por minuto.
- B: dejarlo así: requiere un token válido, el riesgo es bajo en un consultorio pequeño.

### Al implementarlo
Test en `AuthControllerTest` (7.º intento → 429) y nota en `API.md` (sección Auth).

## 2026-11-08 - La búsqueda distingue tildes («perez» no encuentra «Pérez»)
**Estado:** Aplicado (2026-11-09, commit backend `2122dff`; pacientes y usuarios)
**Detectado en:** Usuarios (revisión); afecta igual a Pacientes

### Problema
`whereLike` usa `ILIKE`: ignora mayúsculas pero no tildes. Buscar «perez» o «maria» no encuentra «Pérez» ni «María»,
algo habitual al escribir rápido. Hoy el frontend lo explica en el estado vacío de Pacientes («Revise la ortografía,
incluidas las tildes»).

### Opciones
- **A (recomendada): extensión `unaccent` de PostgreSQL** y comparar `unaccent(columna) ILIKE unaccent(?)` en los
  scopes `search` de `Patient` y `User`. Necesita una migración `CREATE EXTENSION IF NOT EXISTS unaccent`.
- B: columna normalizada (sin tildes) mantenida por el modelo; más trabajo, sin depender de la extensión.
- C: dejarlo así.

### Al implementarlo
Migración de la extensión (también en `tesis_test`), tests de búsqueda con y sin tilde en `PatientControllerTest` y
`UserControllerTest`, y nota en `API.md`.

## 2026-11-08 - `updatePassword` asume un token personal
**Estado:** Aplicado (2026-11-09, commit backend `b09b00b`; con token no personal revoca todos)
**Detectado en:** Usuarios (revisión de la rama `feature/usuarios`)

### Problema
`AuthController@updatePassword` usa `currentAccessToken()->getKey()` para conservar la sesión actual. Con token
Bearer funciona; si algún día se autentica por cookie (`TransientToken`), `getKey()` no existe y daría un 500.

### Opciones
- **A (recomendada): conservar solo si es `PersonalAccessToken`** (`instanceof`) y, si no, revocar todos los tokens.
- B: dejarlo así mientras el SPA use solo Bearer (hoy es así).

### Al implementarlo
Un test con `Sanctum::actingAs` (token transitorio) que espere 204.

## 2026-11-10 - Diseño del módulo de pagos (efectivo y transferencia)
**Estado:** Aplicado (2026-11-10, commit backend `2c42599`)
**Detectado en:** planificación del módulo Pagos

### Problema
`TITULACION.md` solo preveía pagos en efectivo y `API.md` no tenía endpoints de pagos, así que el frontend no podía
construir el módulo. El consultorio también recibe transferencias, que hay que verificar en el banco antes de darlas
por cobradas, y el recibo no puede presentarse como factura (requiere autorización del SRI, fuera del alcance).

### Opciones
- A (recomendada, aprobada): efectivo y transferencia; la transferencia nace `pendiente` hasta confirmarla. Pagos
  inmutables (se anulan con motivo, quién y cuándo), n.º de recibo correlativo que no se reutiliza, recibo PDF en el
  backend con dompdf (A5, tablas, «Este documento no constituye factura»), cierre de caja con totales por método.
  Ventaja: datos y numeración en un solo lugar; la misma librería sirve para los reportes PDF.
- B: generar el PDF en el navegador (`@react-pdf/renderer`). Descartada: duplica datos y numeración en el cliente.
- C: solo efectivo. Descartada: no refleja cómo cobra el consultorio.

### Al implementarlo
Roles: secretaria registra, confirma y anula; admin solo lee; médico solo ve `estado_pago` en la consulta.
Migración nueva (`metodo_pago`, `referencia`, `banco`, `numero_recibo`, confirmación y anulación) con CHECK en BD,
tests de estados, roles, numeración, anulación y cierre de caja; `API.md`, `TITULACION.md` y Bruno actualizados.

## 2026-11-11 - PDF del cierre de caja, reportes de ingresos y objetos de BD para el dashboard
**Estado:** Aplicado (2026-11-11, opción A; backend sin commit, ver la entrada del mismo día en cambios-para-backend)
**Detectado en:** módulo Pagos (cierre de caja), planificación de Reportes + Dashboard

### Problema
- El cierre de caja solo se ve en pantalla: no hay un PDF para imprimir el arqueo del día y firmarlo al entregar el efectivo.
- No hay resumen de ingresos por mes o año (RF24): hoy solo se pueden filtrar pagos por fechas en el listado.
- Para la tesis se necesitan procedimientos almacenados, funciones y triggers que el profesor de base de datos pueda
  evaluar, y deben resolver algo real, no estar puestos solo para cumplir.
- Hoy el médico no ve los pagos, pero en un consultorio es el dueño y quien más necesita los reportes de ingresos.

### Opciones
- A (recomendada): 1) `GET /cash-closing/pdf?date=` con dompdf (totales, pagos del día, anulados con motivo, firmas
  «Entrega: secretaria» y «Recibe»), con un ícono de descarga junto al total en el frontend. 2) En Reportes, el
  «Reporte de ingresos» por mes (una fila por día) y por año (una fila por mes), con totales por forma de pago y por
  servicio y un PDF resumido, sin listar todos los pagos. 3) Objetos en PostgreSQL creados por migraciones y probados
  con Pest: `fn_ingresos_por_periodo(desde, hasta, agrupacion)`, `fn_resumen_dashboard(fecha)` y
  `fn_citas_por_estado(desde, hasta)` (`RETURNS TABLE`), el trigger `trg_pagos_inmutables` (sin DELETE ni cambios de
  monto o número de recibo) y, opcional, el procedimiento `sp_cerrar_caja(fecha, usuario)`, que guarda una foto del
  cierre en `cierres_caja`. Ventaja: cada objeto tiene un uso real; las reglas de negocio siguen en el backend.
- B: hacer todo con consultas en Laravel. Más simple, pero no cubre el requisito de BD de la tesis.
- C: pasar a procedimientos lo que ya existe (agenda, validación de pagos). Descartada: duplica lógica ya probada.

### Al implementarlo
- Decidir quién ve los reportes de ingresos (propuesta: admin y médico; son totales de dinero, sin datos clínicos).
- La tabla del cierre del día sigue sin paginar (5–20 filas por día); el detalle de un mes se ve en el listado de Pagos.
- Llamar a las funciones desde Laravel (`DB::select`), con permisos y validación de fechas en el backend.
- Tests Pest, `API.md`, Bruno y TITULACION.md (división: reglas en el backend; agregaciones e integridad en la BD).
