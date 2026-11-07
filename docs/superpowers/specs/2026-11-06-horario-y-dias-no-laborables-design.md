# Horario de atención y Días no laborables — Diseño

Estado: enfoque y decisiones de diseño aprobados por el usuario el 2026-11-06, con condiciones.

## Intención

Admin y médico deben poder definir cuándo atiende el consultorio y registrar los días u horas sin atención, sin tocar
la base de datos (RF26 y RF27). Hoy ambas opciones del menú muestran `ModulePlaceholder`.

RF27 busca que las citas afectadas **se reprogramen**, no solo que se informen. Admin y médico crean los bloqueos, pero
solo la secretaria puede reprogramar, y la API entrega `citas_afectadas` únicamente a quien guarda. Por eso, además del
aviso al guardar, la secretaria ve qué citas tiene pendientes.

## Objetivos y límites

- Reemplazar los dos `ModulePlaceholder`, con los permisos de `API.md`. Las tarjetas del Inicio del admin ya enlazan a
  estas rutas y no cambian.
- Usar la API existente. **El backend no cambia.** Lo que falte se anota en la coordinación.
- Sin dependencias nuevas.
- **El horario cargado es provisional y falta confirmarlo con el doctor.** Las pruebas no lo modifican ni lo borran.

### Fuera de alcance

- Cambiar la duración de la cita: la API no lo permite.
- Ver bloqueos ya terminados. La API los oculta por defecto y siguen viéndose en el calendario de Agenda.
- Avisos automáticos a pacientes o notificaciones a la secretaria.
- Aviso en pantalla de que el horario es provisional.

### Lo que sería un fracaso aunque funcione

- Que un error al revisar las citas parezca «no hay citas por reprogramar».
- Que el admin vea datos de pacientes o de sus citas.
- Que una prueba cambie el horario de la base de datos.

## Decisiones del usuario

| Tema | Opción elegida | Alternativa descartada |
|---|---|---|
| Cómo se entera la secretaria | Aviso al guardar **y** citas por reprogramar en cada bloqueo | Solo aviso al guardar: simple, pero el aviso depende de que alguien le avise fuera del sistema |
| Datos del aviso para el admin | Solo fecha y hora | Agregar el nombre del paciente: amplía la tabla de permisos, donde el admin no tiene Citas ni Pacientes |
| Pantallas y formularios | Dos pantallas con panel lateral | Páginas `/new` y `/:id/edit`: más rutas para formularios cortos. Una pantalla con pestañas: obliga a cambiar el menú y las tarjetas del admin |

## Permisos

| Acción | admin | medico | secretaria |
|---|---|---|---|
| Ver Horario y Días no laborables | sí | sí | sí |
| Crear, editar y eliminar | sí | sí | no: sin botones |
| Ver citas por reprogramar | no: la agenda le da 403 | sí | sí |
| Reprogramar | no | no | sí |

`can.manageSchedule(rol)` en `src/auth/permissions.ts` decide los botones de gestión.

## Horario de atención (`/schedule/hours`)

- Una fila por día, siempre de lunes a domingo, con sus turnos ordenados. Sin turnos: «No se atiende».
- `dia_semana` 7 es domingo. Los nombres salen de una lista fija, porque un día sin turnos no llega en la API.
- Con permiso:
  - «Agregar turno» en cada día con menos de 2 turnos, con ese día ya elegido.
  - Editar y eliminar en cada turno, con `TableActionButton`.
- **Formulario en panel:** Día, Inicio y Fin.
- **Editar:** pide confirmación antes de enviar; si se cancela, conserva lo escrito.
- **Eliminar:** la confirmación indica día y horas. Dice que las citas ya agendadas no se cancelan.
- **Editar o eliminar turnos:** la confirmación dice «Las citas ya agendadas no se cancelan. Si alguna queda fuera del
  horario, se le avisará.». Si la API informa citas fuera del horario, se muestra el aviso de `citas_afectadas`, con el
  título «Turno actualizado» o «Turno eliminado» y el texto «quedaron fuera del horario».

## Días no laborables (`/schedule/blocks`)

- Lista de `GET /schedule/blocks` sin filtros, ordenada como llega: incluye los bloqueos que terminan hoy o después.
- Cada bloqueo muestra fechas (`25/12/2026` o `24/12/2026 – 26/12/2026`), «Día completo» o `15:00–19:00`, y motivo.
- Vacío: «No hay días no laborables registrados».
- Con permiso: «Nuevo día no laborable», y editar y eliminar en cada bloqueo.
- **Formulario en panel:**
  - Fecha de inicio y Fecha de fin. Al elegir el inicio con el fin vacío, el fin toma el mismo valor.
  - Duración: «Día completo» o «Por horas». Con «Por horas» aparecen Inicio y Fin, y se indica que aplican a cada día del rango.
  - Motivo, obligatorio, máximo 255 caracteres.
- **Al crear:** el inicio no puede ser anterior a hoy, en la zona del consultorio. **Al editar** no se limita, igual que en la API.
- **Día completo:** no envía horas. Al editar un bloqueo por horas, esto lo convierte en día completo.
- **Editar:** confirmación antes de enviar; si se cancela, conserva lo escrito.
- **Eliminar:** la confirmación indica motivo y fechas, y que esos días vuelven a aceptar citas.

## Validación de horas

Se aplica a Inicio y Fin en el formulario de turnos y en el de bloqueos «Por horas». Si falla, el error se muestra bajo
el campo y no se llama a la API.

| Caso | Ejemplos | Mensaje |
|---|---|---|
| Vacío | | «Ingrese la hora de inicio.» o «Ingrese la hora de fin.», bajo su campo |
| Formato incorrecto | `25:00`, `24:00`, `09:60`, `9:5`, `0900`, `abc` | «Use el formato HH:mm de 24 horas, por ejemplo 09:00.», bajo su campo |
| Inicio igual o posterior al fin | `13:00` a `13:00`, `15:00` a `09:00`, `9:00` a `09:00` | «La hora de inicio debe ser anterior a la hora de fin.», bajo Fin |

- Son válidas `00:00` y `23:59`.
- **Hora de un dígito:** `9:00` se acepta y se completa a `09:00` al salir del campo. Solo se completa la hora; los
  minutos siempre llevan dos dígitos, por lo que `9:5` se rechaza.
- **Enviar con Enter sin salir del campo:** se aplica la misma regla. La API siempre recibe `09:00`, y la comparación de
  inicio y fin se hace con el valor ya completado.

## Aviso de `citas_afectadas`

Después de crear o editar:

- **Sin citas:** solo un toast de confirmación.
- **Con citas:** se cierra el panel y un diálogo indica que el bloqueo se guardó, cuántas citas programadas quedaron
  dentro y que **no se cancelaron**. La lista tiene su propio desplazamiento si es larga.

| Rol | Cada cita muestra | Además |
|---|---|---|
| Admin | Fecha y hora | «Avise a la secretaria para reprogramarlas.» |
| Médico | Fecha, hora y nombre | «Ver en la agenda» (`/appointments?fecha=`) y el mismo pedido de avisar a la secretaria |

- La respuesta se reduce al recibirla, en la propia mutación: `{ id, fecha, hora }` para el admin, y además el nombre
  para el médico. Así el resto de los datos no se guarda en caché ni llega a ningún componente. Sigue viéndose en la
  pestaña de red hasta que el backend lo corrija.
- Nadie ve motivo, observaciones, cédula ni demás datos en este aviso, aunque la API los envíe.
- Con una sola cita, los textos van en singular («quedó dentro», «reprogramarla»).

## Citas por reprogramar

Visible para secretaria y médico. El médico también la ve porque así no pierde la lista al cerrar el aviso.

- **Fuente:** `GET /schedule/blocks/{id}/affected-appointments`, una llamada por bloqueo al cargar la pantalla, porque la
  lista muestra cuántas citas tiene cada uno. Sin límite de fechas y con la misma regla que `citas_afectadas`.
- **Solo bloqueos actuales y futuros:** se consultan los que terminan hoy o después, en la zona del consultorio. Un bloqueo
  terminado no puede tener citas pendientes. Para evitar una llamada por bloqueo, se recomendó al backend incluir el conteo.
- **Regla, solo en el backend:** cita `programada` y aún no terminada, en la zona del consultorio. Una cita en curso
  todavía cuenta. Las atendidas, canceladas, marcadas «No asistió» o ya terminadas no cuentan.

| Situación | Se muestra |
|---|---|
| Cargando | Esqueleto |
| Sin citas | «Sin citas por reprogramar» |
| Con citas | Botón «N citas por reprogramar», que despliega la lista |
| Error | «No se pudieron revisar las citas» y «Reintentar». Un error **nunca** parece un cero |

Cada cita de la lista:

- **Secretaria:** fecha, hora, paciente (con la marca «Eliminado» si corresponde), teléfono y «Reprogramar», que abre
  `/appointments/{id}/edit`. Al terminar vuelve a Días no laborables y la cita sale de la lista.
- **Médico:** fecha, hora, paciente y «Ver en la agenda».

## Comportamiento común

- **Actualización:** tras guardar o eliminar se refrescan horario y bloqueos, y también agenda y horarios libres
  (`appointmentKeys.all`), porque ambos dependen de ellos.
- **Sin red:** consultas y guardados usan `networkMode: 'always'`. Los guardados fallan de inmediato, avisan y no se
  envían después; el panel sigue abierto con lo escrito. Las consultas reintentan 2 veces, unos 3 s, y luego muestran el error.
- **Volver a la pestaña:** bloqueos y citas por reprogramar se refrescan, para ver bloqueos creados en otro equipo.
- **Errores:**
  - 422: bajo cada campo, también `dia_semana` («ya tiene 2 turnos») y `hora_inicio` (cruce).
  - Otros: toast global, y el panel conserva lo escrito.
  - La consulta de citas por reprogramar usa `meta.silent`, porque su error se muestra junto al dato.
- **Listas:** con error y sin datos, `ErrorState`. Con datos ya cargados, si falla un refresco se mantienen.
  **Excepción:** en citas por reprogramar, el error tiene prioridad sobre los datos previos, para que un dato viejo nunca
  parezca «Sin citas por reprogramar».
- **Registro que ya no existe (404 con un panel abierto):** vale para los paneles de turnos y bloqueos, sus confirmaciones
  de eliminar y el panel de la cita. Muestra «Este registro ya no existe.», refresca la lista y cierra el panel. Es la
  única excepción a conservar lo escrito, porque no hay nada que guardar. El 404 de la API viene en inglés y no se muestra.
- **Panel:** no se cierra al hacer clic fuera ni con Escape, para no perder lo escrito. Se cierra con «Cancelar» o la X,
  que se deshabilitan mientras se guarda.
- **Móvil:** filas y bloqueos se apilan; sin tablas anchas.
- **Diseño:** solo clases semánticas de `src/index.css`.

## Excepción a la regla de `DataTable` (aprobada)

Ninguna de las dos pantallas usa `components/data-table/`, igual que «Citas de hoy» en Inicio.

**Motivo:** `DataTable` trabaja con paginación, orden y filtros del backend, y estos endpoints no los ofrecen. Además, el
horario son siempre 7 filas fijas, y los bloqueos necesitan una lista desplegable por fila.

Se mantienen estas reglas: filas no clicables, acciones con `TableActionButton` y confirmaciones con `ConfirmDialog`.

## Backend

Las tres recomendaciones se aplicaron el 2026-11-06 (backend `be5154a`, `7eaf70f` y `0ee5dc0`):

1. `citas_afectadas` llega al admin solo con `id`, `fecha` y `hora`. El frontend las sigue reduciendo al recibirlas.
2. `PUT` y `DELETE /schedule/hours/{id}` informan las citas que quedan fuera del horario. `DELETE` responde 200.
3. `GET /schedule/blocks/{id}/affected-appointments` reemplaza el cálculo en el frontend y su ventana de 62 días.

## Pruebas

- Playwright con API simulada en `e2e-local/horario/`, ignorada por git. Ninguna escritura llega al backend.
- Recorrido real con los tres roles solo de lectura: **aborta** y marca como fallo cualquier petición distinta de `GET`,
  login y logout, antes de que llegue al backend. Así, el horario provisional y los bloqueos no se tocan. Login y logout
  solo escriben el token de sesión.

## Decisiones de diseño aprobadas

Propuestas durante el diseño y aprobadas por el usuario el 2026-11-06:

- **Horas como texto `HH:mm`, no `type="time"`:** ese control puede mostrar AM/PM según el sistema, y la interfaz exige 24 h.
- **Citas por reprogramar también para el médico.**
- **Citas de hoy cuya hora ya pasó:** aprobado que contaran si seguían `programada`. **Cambió el 2026-11-06:** el backend
  ahora excluye las ya terminadas, y el frontend sigue a la API.
- **Duración como `Select`:** ya está disponible, sin agregar un componente nuevo.

## A criterio de quien implementa

Detalles visuales dentro del sistema de diseño, íconos y textos no fijados aquí.

## Decisiones aprobadas tras la revisión

Aprobadas por el usuario el 2026-11-06:

- **Excepción a `DataTable`:** los endpoints no paginan, ordenan ni filtran por columna, y simularlo contradice `CLAUDE.md`.
- **Datos reducidos en la propia mutación**, no al mostrar el aviso: menos datos del admin en memoria.
