# Pantalla Inicio por rol — Diseño

Estado: aprobado por el usuario el 2026-11-06.

## Intención

Inicio deja de ser un saludo y responde lo que cada rol necesita al abrir el sistema:

- **Médico:** cómo va el día y a quién atiende ahora, con sus alergias a la vista.
- **Secretaria:** las citas de hoy, sin datos clínicos, y acceso directo a crear citas y pacientes.
- **Admin:** acceso simple a sus módulos.

## Objetivos y límites

- Reutilizar los endpoints actuales. **El backend no cambia.**
- Sin gráficos ni dependencias nuevas.
- Sin una llamada por cada cita para obtener datos clínicos.
- Fuera de alcance: dashboard con estadísticas, citas de otros días y citas canceladas en Inicio.

## Enfoques considerados

| Enfoque para las alergias | Ventajas | Desventajas |
|---|---|---|
| **Elegido:** `GET /patients/{id}/history` solo de la próxima paciente | Sin cambios en el backend; una sola llamada; el permiso clínico sigue en su endpoint | Una llamada adicional |
| Agregar `alergias` a la cita en la agenda | Todo llega en una respuesta | Mete datos clínicos en una respuesta que también recibe la secretaria; exige filtrar por rol |

## Datos

| Dato | Fuente | Llamadas |
|---|---|---|
| Citas, contadores, próxima paciente y bloqueo | `GET /appointments/agenda?from=hoy&to=hoy` (ordenado por hora, sin canceladas) | 1 |
| Alergias (solo médico) | `GET /patients/{id}/history` de la próxima paciente | 0 o 1 |
| Admin | `itemsForRol('admin')` de `navigation.ts`, sin `/` | 0 |

La agenda da 403 al admin y la historia da 403 a la secretaria: cada rol tiene su componente y nunca lanza
consultas ajenas.

## Médico

- **Contadores:**
  - Citas de hoy = todas las de la agenda (no canceladas).
  - Atendidas = `atendida`.
  - Pendientes = `programada`.
  - Si hay alguna `no_asistio`, «Citas de hoy» muestra «N no asistió», para que los números cuadren.
- **Próxima paciente:** la primera cita `programada` por hora, aunque su hora ya haya pasado.
  - Muestra hora, nombre, n.º de historia, motivo y alergias.
  - **Retrasada:** si `hora` es menor que la hora actual del consultorio (`nowInZone`). A la hora exacta no lo está.
  - **«No asistió»:** visible solo cuando está retrasada. Usa la misma acción que `AppointmentSheet`: diálogo de
    confirmación, observaciones opcionales y `PATCH /appointments/{id}/status`.
  - **«Registrar consulta»:** va a `/patients/{id}/consultations/new?cita={id}`. Se oculta si la paciente está eliminada.
  - **«Ver ficha»:** va a `/patients/{id}`. También para pacientes eliminadas, en solo lectura.
  - **Eliminada:** muestra la marca «Eliminado».
  - **Sin `programada`:** «No quedan citas pendientes hoy», sin llamada a la historia.
- **Alergias:**
  - Con texto: resaltadas.
  - Vacías o historia con `id: null`: «Sin alergias registradas», nunca «No tiene».
  - Cargando: esqueleto.
  - Error: «No se pudieron cargar las alergias» y «Reintentar». Un error nunca debe parecer ausencia de alergias.
  - Se refrescan igual que la agenda. Si el refresco falla y había alergias conocidas, se muestran junto a «No se
    pudieron actualizar las alergias». Este error se muestra junto al dato, sin aviso global.
  - Las alergias de una paciente no se muestran mientras carga la siguiente.
- **Citas de hoy:** hora, paciente, estado y «Ver detalle» (abre `AppointmentSheet`).

## Secretaria

- Acciones «Nueva cita» (`/appointments/new`) y «Nuevo paciente» (`/patients/new`), siempre visibles.
- Lista: hora, paciente, teléfono, estado y «Ver detalle». **Sin motivo ni observaciones en la lista.**
- `AppointmentSheet` sigue mostrando el motivo, como en Agenda, porque ella lo escribe al crear la cita.

### Posible mejora futura (no se hace ahora)

Ocultar el motivo es solo de pantalla: la API sigue enviando `motivo` y `observaciones` a la secretaria en la agenda.
Si el consultorio decide que son confidenciales frente a ella, habría que omitirlos en el backend y revisar también
Agenda, el listado y el formulario de citas.

## Admin

Saludo y tarjetas con enlace a Usuarios, Horario de atención y Días no laborables. Las descripciones se agregan en
`NAV_ITEMS` para no repetir el menú.

## Comportamiento común

- **Encabezado:** fecha larga de hoy en la zona del consultorio.
- **Bloqueo de día completo hoy:** aviso con su motivo. Si además hay citas, la lista se mantiene, porque crear un
  bloqueo no cancela las citas ya agendadas. Los bloqueos parciales no se muestran.
- **Estados:** carga, vacío («No hay citas hoy») y error con reintento. Si falla un refresco en segundo plano, los
  datos ya cargados se mantienen en pantalla (ver «Refrescos que fallan»).
- **Móvil:** los contadores se mantienen en una fila y cada cita se apila en dos líneas.
- **Volver:** las pantallas abiertas desde Inicio vuelven a Inicio y su enlace dice «Inicio».

### Refresco

- Cada 60 s mientras la pestaña está visible; **en pausa cuando no lo está**.
- Decisión de implementación: al volver a la pestaña se refresca de inmediato, para no mostrar datos de hasta 60 s atrás.
- **Justo después** de registrar consulta, marcar «No asistió» o cancelar se refrescan lista y contadores.
- «Retrasada» se recalcula en cada refresco aunque los datos no cambien.

### Refrescos que fallan

- El aviso global de error se muestra **una sola vez** por racha de fallos, no cada minuto.
- Sin red, la agenda, las alergias y el cambio de estado **fallan de inmediato** (`networkMode: 'always'`) en lugar de
  pausarse en silencio. Un cambio de estado sin red no se envía después: se avisa y hay que repetirlo.
- Mientras los refrescos sigan fallando, la lista conserva los datos y muestra una nota discreta:
  «Sin conexión · datos de las HH:MM». Si responde el servidor con error (5xx), dice «No se pudo actualizar · datos de
  las HH:MM», porque sí hay conexión. HH:MM es la hora del último refresco correcto, en la zona del consultorio.
- Cuando un refresco funciona, la nota desaparece. Si después vuelve a fallar, es una racha nueva y hay un nuevo aviso.

## Excepción a la regla de `DataTable`

`CLAUDE.md` pide usar siempre `components/data-table/` en las tablas de datos. La lista «Citas de hoy» es una
**excepción aprobada** y usa una lista simple.

**Motivo:** muestra un solo día, sin paginación, orden, filtros ni columnas configurables, y `GET /appointments/agenda`
no es paginado. `DataTable` agregaría controles sin función y estado innecesario en la URL de Inicio.

Se mantiene la otra regla de esas tablas: las filas no son clicables y la acción es un botón explícito.

## Backend

Sin cambios. Se usan `agenda`, `history` y `status` tal como están en `API.md`.

## A criterio de quien implementa

Detalles visuales dentro del sistema de diseño (solo clases semánticas), íconos y textos no fijados aquí.

## Pendientes

Puntos menores de la revisión independiente, sin corregir. Se anotaron el 2026-11-06 y ninguno impide usar Inicio.
Salvo que se indique otra cosa, se confirmaron leyendo el código y no ejecutando los pasos.

### 1. «Volver» dice «Pacientes» al llegar desde Inicio

- **Qué pasa:** al entrar a la ficha pasando por una consulta, el enlace dice «Pacientes» y lleva a la tabla, no a Inicio.
- **Causa:** `AppointmentSheet` envía a la consulta solo `{ from: '/' }`, sin `list`. `ConsultationDetailPage` pasa
  `{ list }` vacío a la ficha, y `usePatientNav` usa `/patients` por defecto.
- **Comprobado:** en el navegador, con API simulada, la consulta recibe `{ from: '/' }`, sin `list`. El resto, en el código.
- **Cómo reproducirlo:**
  1. Como médico, en Inicio, pulsar «Ver detalle» en una cita con consulta registrada.
  2. Pulsar «Ver consulta» y luego «Ficha del paciente».
  3. El enlace superior dice «Pacientes»; debería decir «Inicio».

### 2. El error parpadea cada 60 s si no hay datos

- **Qué pasa:** si la agenda nunca cargó, «No se pudo cargar la información» desaparece cada 60 s y se ven esqueletos
  durante unos 3 s. También mueve de sitio el botón «Reintentar» mientras se intenta pulsarlo.
- **Causa:** sin datos en caché, cada refresco automático devuelve la consulta al estado de carga hasta agotar los
  reintentos.
- **Comprobado:** en el navegador, con API simulada y error 500: esqueletos del segundo 60 al 62,5 y de nuevo el error en el 63.
- **Cómo reproducirlo:**
  1. Con la sesión iniciada como secretaria o médico, hacer que `GET /appointments/agenda` falle. Por ejemplo, detener
     el backend o bloquear esa URL en DevTools.
  2. Recargar Inicio y esperar a que aparezca el error.
  3. Esperar 60 s: el error se reemplaza por esqueletos y vuelve unos 3 s después.

### 3. La tarjeta sigue atrasada si el refresco falla tras un cambio correcto

- **Qué pasa:** el cambio de estado se guarda y se confirma, pero la tarjeta sigue mostrando a la misma paciente hasta el
  siguiente refresco correcto. Repetir la acción da 422 en `errors.estado`.
- **Causa:** Inicio se actualiza volviendo a pedir la agenda, sin aplicar a los datos en caché la respuesta del `PATCH`.
- **Cómo reproducirlo:**
  1. Como médico, en Inicio, con una próxima paciente retrasada, bloquear solo `GET /appointments/agenda` en DevTools.
  2. Pulsar «No asistió» y confirmar.
  3. El cambio se confirma, pero la tarjeta sigue igual hasta quitar el bloqueo y esperar el siguiente refresco.

### 4. La racha de avisos no se reinicia al cerrar sesión

- **Qué pasa:** si otra persona entra en la misma pestaña el mismo día y la agenda sigue fallando, no ve el aviso global.
  Sí ve el error o la nota dentro de la lista.
- **Causa:** el conjunto `avisadas` de `src/lib/query-client.ts` vive fuera de la caché, y `queryClient.clear()` no lo
  vacía. Su clave incluye la fecha, por lo que se repite durante todo el día.
- **Cómo reproducirlo:**
  1. Como secretaria, bloquear `GET /appointments/agenda` en DevTools. Aparece el aviso global.
  2. Sin recargar la pestaña, cerrar sesión y entrar como médico, con el bloqueo activo.
  3. No aparece un nuevo aviso global.

### 5. Icono de alergias poco visible en tema oscuro

- **Qué pasa:** el icono de advertencia casi no se distingue junto a las alergias.
- **Causa:** usa `text-warning-foreground`, un tono muy oscuro también en tema oscuro (`oklch(0.2 0.04 70)`), sobre
  `bg-warning/15` y la tarjeta oscura. Falta medir el contraste.
- **Cómo reproducirlo:** con tema Oscuro, como médico, abrir Inicio con una próxima paciente que tenga alergias registradas.

### 6. Estructura `dt`/`dd` de los contadores

- **Qué pasa:** el HTML de los contadores no es válido y un lector de pantalla podría no asociar cada número con su
  etiqueta. No se nota a simple vista.
- **Causa:** en `DoctorHome`, `dt` y `dd` quedan dentro de dos `div` anidados (`Card` y `CardContent`), y `dl` solo admite
  un nivel de `div` para agruparlos.
- **Cómo reproducirlo:** como médico, abrir Inicio con citas e inspeccionar `Resumen de hoy` con DevTools o pasar el HTML
  por un validador.
