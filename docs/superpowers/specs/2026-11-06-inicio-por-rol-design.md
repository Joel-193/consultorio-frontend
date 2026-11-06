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
