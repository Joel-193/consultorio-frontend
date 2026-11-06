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
- **Editar o eliminar turnos:** la API no informa qué citas quedan fuera del horario. El texto de confirmación lo advierte:
  «Revise la Agenda: las citas ya agendadas no cambian». Queda como recomendación para el backend.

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

Visible para secretaria y médico. El médico también la ve porque ya puede leer la agenda y así no pierde la lista al
cerrar el aviso (decisión de diseño, no pedida).

- **Fuente:** una sola llamada a `GET /appointments/agenda` desde hoy hasta hoy + 62 días, el máximo que admite la API.
- **Regla, igual a `AgendaService::affectedAppointments`:**
  - Solo estado `programada`. Las citas atendidas, canceladas o marcadas «No asistió» nunca cuentan, aunque sean de hoy.
  - Fecha dentro del bloqueo.
  - Día completo, o `hora < hora_fin` y `hora_inicio < hora + duracion_cita`.
- **Citas de hoy cuya hora ya pasó:** se cuentan solo si siguen pendientes (`programada`), como hace la API, porque se
  pueden reprogramar a una hora futura.

| Situación | Se muestra |
|---|---|
| Cargando | Esqueleto |
| Bloqueo cubierto por la ventana, sin citas | «Sin citas por reprogramar» |
| Bloqueo cubierto, con citas | Botón «N citas por reprogramar», que despliega la lista |
| Bloqueo parcialmente cubierto, sin citas | «Sin citas hasta el dd/MM/yyyy» |
| Bloqueo parcialmente cubierto, con citas | Botón «N citas por reprogramar» y la nota «revisado hasta el dd/MM/yyyy» |
| Bloqueo fuera de la ventana | «Citas sin revisar: faltan más de 62 días» |
| Bloqueo que empezó antes de hoy, sin citas | «Sin citas desde hoy» (o «Sin citas desde hoy hasta el dd/MM/yyyy» si además es parcial) |
| Bloqueo que empezó antes de hoy, con citas | Botón «N citas por reprogramar» y la nota «revisado desde hoy» (y «hasta el dd/MM/yyyy» si es parcial) |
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
- **Panel:** no se cierra al hacer clic fuera ni con Escape, para no perder lo escrito. Se cierra con «Cancelar» o la X,
  que se deshabilitan mientras se guarda.
- **Móvil:** filas y bloqueos se apilan; sin tablas anchas.
- **Diseño:** solo clases semánticas de `src/index.css`.

## Excepción a la regla de `DataTable`

Ninguna de las dos pantallas usa `components/data-table/`, igual que «Citas de hoy» en Inicio.

**Motivo:** `DataTable` trabaja con paginación, orden y filtros del backend, y estos endpoints no los ofrecen. Además, el
horario son siempre 7 filas fijas, y los bloqueos necesitan una lista desplegable por fila.

Se mantienen estas reglas: filas no clicables, acciones con `TableActionButton` y confirmaciones con `ConfirmDialog`.

## Backend

Sin cambios. Se anotan tres recomendaciones en `.claude/docs/recomendaciones-para-backend.md`:

1. `citas_afectadas` envía al admin datos de pacientes y citas que la tabla de permisos no le da.
2. Editar o eliminar un turno no informa qué citas quedan fuera del horario.
3. No hay forma de consultar las citas afectadas de un bloqueo: obliga a repetir la regla en el frontend y limita la
   revisión a 62 días.

## Pruebas

- Playwright con API simulada en `e2e-local/horario/`, ignorada por git. Ninguna escritura llega al backend.
- Recorrido real con los tres roles solo de lectura: **aborta** y marca como fallo cualquier petición distinta de `GET`,
  login y logout, antes de que llegue al backend. Así, el horario provisional y los bloqueos no se tocan. Login y logout
  solo escriben el token de sesión.

## Decisiones de diseño aprobadas

Propuestas durante el diseño y aprobadas por el usuario el 2026-11-06:

- **Horas como texto `HH:mm`, no `type="time"`:** ese control puede mostrar AM/PM según el sistema, y la interfaz exige 24 h.
- **Citas por reprogramar también para el médico.**
- **Citas de hoy cuya hora ya pasó:** se cuentan solo si siguen pendientes (`programada`).
- **Duración como `Select`:** ya está disponible, sin agregar un componente nuevo.

## A criterio de quien implementa

Detalles visuales dentro del sistema de diseño, íconos y textos no fijados aquí.

## Decisiones tomadas tras la revisión del spec (para revisar después)

El usuario pidió decidir lo dudoso con el criterio más conservador y anotarlo aquí. Se tomaron el 2026-11-06:

- **Citas de días pasados dentro de un bloqueo ya iniciado:** la API las cuenta al guardar, pero la ventana de la agenda
  empieza hoy. Se mantiene una sola llamada y el texto aclara «desde hoy», para no afirmar que no hay citas. Por eso el
  número puede ser menor que el del aviso. **Alternativa descartada:** una segunda consulta hacia atrás.
- **Excepción a `DataTable`:** se aplica como está descrita. **Motivo:** los endpoints no paginan, ordenan ni filtran por
  columna, y simularlo contradice `CLAUDE.md`. La excepción no quedó aprobada por separado: revisar.
- **Datos reducidos en la propia mutación**, no al mostrar el aviso: menos datos del admin en memoria.

