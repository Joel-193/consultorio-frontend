# Horario de atención y Días no laborables — Plan de implementación

> **Ejecución elegida por el usuario:** Native. Las 6 tareas las implementa quien ejecuta el plan, usando superpowers:executing-plans. Un revisor independiente revisa el spec y el plan antes de implementar, y otro revisa todo el conjunto al final. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reemplazar los dos `ModulePlaceholder` por pantallas para gestionar turnos y bloqueos, con aviso de
`citas_afectadas` y citas por reprogramar.

**Architecture:** Un módulo `src/features/schedule/` con hooks y funciones puras, una página por opción del menú y
formularios en `Sheet`. Las citas por reprogramar se calculan con una sola llamada a la agenda.

**Tech Stack:** React 19, TypeScript, TanStack Query, React Router, react-hook-form + zod, shadcn/ui (ya instalados).

**Spec:** `docs/superpowers/specs/2026-11-06-horario-y-dias-no-laborables-design.md`

## Global Constraints

- Sin dependencias nuevas y sin cambios en `../backend`.
- Se trabaja en la rama `feature/horario-dias-no-laborables`. **`main` no se toca** hasta que el usuario pruebe y decida integrar.
- El primer commit de la rama es solo de documentación. Después, un commit por tarea.
- **Al cerrar cada tarea:** lint, build y pruebas de la tarea y de las anteriores, sin fallos.
- **Si algo contradice el spec durante la implementación, parar y preguntar al usuario** en lugar de decidir.
- **Ninguna prueba escribe en la base de datos ni modifica el horario provisional.**
- Solo clases semánticas de `src/index.css`; texto en español; fechas `dd/MM/yyyy` en pantalla y horas de 24 h.
- Consultas y mutaciones del módulo con `networkMode: 'always'`.
- `bun run lint` y `bun run build` sin errores al terminar cada tarea.

## Cómo se prueba

Igual que Inicio: Playwright en `e2e-local/`, ignorada por git, con la API simulada y la hora fijada el 2026-11-06 a las
10:31 en Guayaquil. La ventana de citas por reprogramar termina el **2027-01-07**.

- Casos: `e2e-local/horario/run.mjs`. Se ejecutan con `node horario/run.mjs [ids]` desde `e2e-local/`.
- Simulación: `e2e-local/inicio/lib.mjs` agrega `/schedule/hours` y `/schedule/blocks`:
  - Estado: `api.horas`, `api.bloqueosLista`.
  - Respuestas forzadas: `api.saveResponse`, `api.citasAfectadas`.
  - `api.bloqueos`, usado por la agenda, no cambia.
- Cada tarea escribe primero sus casos, comprueba que fallan y luego implementa.

## Review Focus

1. Falla la agenda al revisar citas → nunca se muestra «Sin citas por reprogramar» (caso P4).
2. Bloqueo a más de 62 días, o que termina después de la ventana → no afirma que no hay citas (casos P5 y P6).
3. La API envía todos los datos al admin → ninguno aparece en el DOM y no se llama a la agenda (caso V2).
4. Se guarda sin red → el panel sigue abierto con lo escrito y nada se envía al reconectar (casos F3 y B7).
5. Navegador en otra zona horaria → «hoy» es el del consultorio al validar el inicio y calcular la ventana (caso B8).

---

### Task 1: Horario de atención en lectura

**Files:**
- Create: `src/features/schedule/api.ts`, `src/features/schedule/schedule-utils.ts`, `src/features/schedule/HoursPage.tsx`
- Modify: `src/App.tsx:79`, `src/auth/permissions.ts`, `src/types/appointment.ts`
- Test: `e2e-local/horario/run.mjs`, `e2e-local/inicio/lib.mjs`

**Interfaces:**
- Produces, en `api.ts`:
  - `scheduleKeys = { all: ['schedule'], hours: ['schedule', 'hours'], blocks: ['schedule', 'blocks'] }`.
  - `useBusinessHours(): UseQueryResult<BusinessHour[]>`.
- Produces, en `schedule-utils.ts`:
  - `DIAS_SEMANA: { value: number; label: string }[]`, de 1 Lunes a 7 Domingo.
  - `TIME_24H = /^([01]\d|2[0-3]):[0-5]\d$/`.
  - `hoursSchema`, reglas zod de Inicio y Fin con los mensajes del spec, compartidas por los dos formularios.
- Produces: `can.manageSchedule(rol)`, true para `admin` y `medico`.
- Produces, en `types/appointment.ts`:
  - `BusinessHourInput = { dia_semana: number; hora_inicio: string; hora_fin: string }`.
  - `ScheduleBlockInput = { fecha_inicio: string; fecha_fin: string; motivo: string; hora_inicio?: string; hora_fin?: string }`.
  - `SavedBlock = { data: ScheduleBlock; citas_afectadas: Appointment[] }`.

- [ ] **Paso 1: Escribir los casos.**
  - H1: `dia_semana` 7 aparece en la fila Domingo y los días sin turnos dicen «No se atiende», siempre 7 filas en orden.
  - H2: un día con dos turnos los muestra ordenados.
  - H3: la secretaria ve el horario, sin botones de gestión.
  - H4: con error y sin datos se ve `ErrorState`, y «Reintentar» carga.
  - H5: sin red, falla y no se queda en carga indefinida.
  - H6: un médico y un admin ven «Agregar turno»; la tarjeta del Inicio del admin abre esta pantalla.
- [ ] **Paso 2: Ejecutarlos.** `node horario/run.mjs H`. Fallan porque se ve `ModulePlaceholder`.
- [ ] **Paso 3: Implementar.** En `App.tsx` se sacan `/schedule/hours` y `/schedule/blocks` de `moduleRoute`; `/users` lo
  sigue usando. Rutas explícitas con `RequireAuth roles={navItem(...).roles}`. `/schedule/blocks` queda con el
  placeholder hasta la Tarea 3. El botón «Agregar turno» aún no abre nada.
- [ ] **Paso 4: Ejecutarlos.** Pasan H1–H6. También `bun run lint && bun run build`.
- [ ] **Paso 5: Commit.** `git commit -m "Horario de atención: vista semanal por rol"`. Sin documentación: ya entró en
  el primer commit de la rama.

### Task 2: Crear, editar y eliminar turnos

**Files:**
- Create: `src/features/schedule/BusinessHourSheet.tsx`
- Modify: `src/features/schedule/api.ts`, `src/features/schedule/HoursPage.tsx`

**Interfaces:**
- Consumes: `TIME_24H`, `DIAS_SEMANA`, `can.manageSchedule`, `BusinessHourInput`.
- Produces: `useSaveBusinessHour()`, con variables `{ id?: number; input: BusinessHourInput }` y resultado `BusinessHour`.
- Produces: `useDeleteBusinessHour()`, con variable `id: number`.
- Ambas invalidan `scheduleKeys.all` y `appointmentKeys.all`.
- Produces: `BusinessHourSheet({ open, hour?, defaultDay?, onClose })`.

- [ ] **Paso 1: Escribir los casos.**
  - F1: crear envía `{ dia_semana, hora_inicio, hora_fin }` con el día de la fila ya elegido, y la lista se actualiza.
  - F2: con 2 turnos, ese día no ofrece «Agregar turno».
  - F3: sin red, el panel sigue abierto con lo escrito; al reconectar no llega ningún `POST`.
  - F4: `25:00`, `24:00`, `09:60`, `9:5`, `9:00`, `0900` y `abc` muestran «Use el formato HH:mm de 24 horas, por ejemplo
    09:00.» bajo su campo, sin llamar a la API.
  - F4b: `13:00` a `13:00` y `15:00` a `09:00` muestran bajo Fin «La hora de inicio debe ser anterior a la hora de fin.»,
    sin llamar a la API.
  - F4c: campos vacíos muestran «Ingrese la hora de inicio.» y «Ingrese la hora de fin.»; `00:00` a `23:59` se envía.
  - F5: 422 en `dia_semana` y en `hora_inicio` se ven bajo sus campos.
  - F6: editar pide confirmación; cancelar conserva lo escrito y no envía `PUT`.
  - F7: eliminar indica día y horas, advierte revisar la Agenda y envía `DELETE`.
  - F8: clic fuera no cierra el panel.
- [ ] **Paso 2: Ejecutarlos.** `node horario/run.mjs F`. Fallan.
- [ ] **Paso 3: Implementar.** Formulario con `key` por turno para reiniciarse al abrir, `applyApiErrors` para 422 y
  `onInteractOutside` con `preventDefault`. La confirmación de editar y eliminar usa `ConfirmDialog`.
- [ ] **Paso 4: Ejecutarlos.** Pasan H y F. También `bun run lint && bun run build`.
- [ ] **Paso 5: Commit.** `git commit -m "Horario de atención: crear, editar y eliminar turnos"`.

### Task 3: Días no laborables

**Files:**
- Create: `src/features/schedule/BlocksPage.tsx`, `src/features/schedule/BlockSheet.tsx`
- Modify: `src/features/schedule/api.ts`, `src/features/schedule/schedule-utils.ts`, `src/App.tsx`

**Interfaces:**
- Produces, en `api.ts`:
  - `useScheduleBlocks(): UseQueryResult<ScheduleBlock[]>`.
  - `useSaveScheduleBlock()`, con variables `{ id?: number; input: ScheduleBlockInput }` y resultado `SavedBlock`.
  - `useDeleteScheduleBlock()`, con variable `id: number`.
  - Las dos mutaciones invalidan `scheduleKeys.all` y `appointmentKeys.all`.
- Produces, en `schedule-utils.ts`:
  - `blockDates(block): string`, `'25/12/2026'` o `'24/12/2026 – 26/12/2026'`.
  - `blockHours(block): string`, `'Día completo'` o `'15:00–19:00'`.
- Produces: `BlockSheet({ open, block?, onClose, onSaved: (saved: SavedBlock) => void })`.

- [ ] **Paso 1: Escribir los casos.**
  - B1: lista con ambos formatos de fecha y de horas; vacío y error tienen su estado.
  - B2: la secretaria ve la lista sin botones de gestión.
  - B3: crear con «Día completo» no envía `hora_inicio` ni `hora_fin`.
  - B4: «Por horas» exige ambas horas y las envía. Repite en este formulario los casos F4, F4b y F4c, con los mismos mensajes.
  - B5: editar un bloqueo por horas a «Día completo» envía `PUT` sin horas.
  - B6: elegir inicio copia el valor al fin vacío; no lo pisa si ya tiene valor.
  - B7: sin red, el panel conserva lo escrito y nada se envía al reconectar.
  - B8: con el navegador en `Asia/Tokyo`, al crear, «hoy» es el 2026-11-06 de Guayaquil.
  - B9: 422 en `fecha_inicio`, `fecha_fin`, `hora_fin` y `motivo` se ven bajo sus campos.
  - B10: editar pide confirmación y cancelar conserva lo escrito; eliminar indica motivo y fechas.
- [ ] **Paso 2: Ejecutarlos.** `node horario/run.mjs B`. Fallan.
- [ ] **Paso 3: Implementar.** Reemplaza el último uso del placeholder en `/schedule/blocks`. `onSaved` muestra por ahora
  un toast de éxito; la Tarea 4 agrega el aviso.
- [ ] **Paso 4: Ejecutarlos.** Pasan H, F y B. También `bun run lint && bun run build`.
- [ ] **Paso 5: Commit.** `git commit -m "Días no laborables: listado y gestión de bloqueos"`.

### Task 4: Aviso de `citas_afectadas`

**Files:**
- Create: `src/features/schedule/AffectedAppointmentsDialog.tsx`
- Modify: `src/features/schedule/BlocksPage.tsx`

**Interfaces:**
- Consumes: `SavedBlock`.
- Produces: `AffectedAppointmentsDialog({ citas: AffectedCita[] | null, onClose })`, con
  `AffectedCita = { id: number; fecha: string; hora: string; paciente?: string }`.
- Produces: `toAffected(citas: Appointment[], rol: Rol): AffectedCita[]`, que para `admin` omite `paciente`.

- [ ] **Paso 1: Escribir los casos.** La simulación devuelve citas con todos los datos, con valores reconocibles.
  - V1: sin citas: toast, sin diálogo.
  - V2: admin: fecha y hora; `body` no contiene nombre, cédula, teléfono, motivo ni observaciones; sin enlace a la
    agenda; ninguna llamada a `/appointments/agenda`.
  - V3: médico: fecha, hora, nombre y «Ver en la agenda» con `?fecha=`; sin motivo ni cédula.
  - V4: el texto dice que no se cancelaron y pide avisar a la secretaria.
  - V5: `PUT` también muestra el aviso.
  - V6: con 40 citas, a 390 px, la lista se desplaza y el botón de cerrar sigue visible.
- [ ] **Paso 2: Ejecutarlos.** `node horario/run.mjs V`. Fallan.
- [ ] **Paso 3: Implementar.** `BlocksPage` llama a `toAffected` en `onSaved`, antes de guardar en el estado, y nunca
  guarda el `Appointment` completo.
- [ ] **Paso 4: Ejecutarlos.** Pasan todos los anteriores. También `bun run lint && bun run build`.
- [ ] **Paso 5: Commit.** `git commit -m "Avisa las citas afectadas al guardar un día no laborable"`.

### Task 5: Citas por reprogramar

**Files:**
- Create: `src/features/schedule/PendingAppointments.tsx`
- Modify: `src/features/schedule/api.ts`, `src/features/schedule/schedule-utils.ts`, `src/features/schedule/BlocksPage.tsx`
- Modify: `src/features/appointments/navigation.ts`

**Interfaces:**
- Produces: `useUpcomingAgenda(enabled: boolean): UseQueryResult<Agenda>`, de `todayApi()` a `addDaysApi(hoy, 62)`, con
  `networkMode: 'always'` y `meta: { silent: true }`.
- Produces, en `schedule-utils.ts`:
  - `pendingForBlock(block: ScheduleBlock, agenda: Agenda): Appointment[]`, con la regla del spec.
  - `blockCoverage(block: ScheduleBlock, hasta: string): 'completa' | 'parcial' | 'ninguna'`.
- Produces: `PendingAppointments({ block, query })`.
- Modify: `useAppointmentNav` acepta `from === '/schedule/blocks'` con igualdad exacta y su etiqueta es «Días no laborables».

- [ ] **Paso 1: Escribir los casos.**
  - P1: bloqueo de día completo con 3 citas: «3 citas por reprogramar»; se despliega con fecha, hora, paciente y teléfono.
  - P2: bloqueo 15:00–19:00 en dos días, con duración 30: cuentan 14:45 y 15:00; no cuentan 14:30 ni 19:00; las canceladas
    y atendidas no cuentan.
  - P3: sin citas: «Sin citas por reprogramar».
  - P4: agenda con 500 o sin red: «No se pudieron revisar las citas» con «Reintentar»; nunca la frase de P3.
  - P5: bloqueo que empieza el 2027-01-08: «Citas sin revisar: faltan más de 62 días».
  - P6: bloqueo del 2027-01-05 al 2027-01-10: «Sin citas hasta el 07/01/2027», y con citas, la nota «revisado hasta el
    07/01/2027».
  - P7: «Reprogramar» abre `/appointments/{id}/edit`; el enlace dice «Días no laborables»; al guardar vuelve y la cita
    sale de la lista.
  - P8: médico: lista sin teléfono ni «Reprogramar», con «Ver en la agenda».
  - P9: admin: sin la sección y sin llamadas a la agenda.
  - P10: `from: '//evil.com'` y `from: '/schedule/blocksX'` se ignoran y vuelven a Agenda.
  - P11: varios bloqueos generan una sola llamada a la agenda en producción.
- [ ] **Paso 2: Ejecutarlos.** `node horario/run.mjs P`. Fallan.
- [ ] **Paso 3: Implementar.** `BlocksPage` llama a `useUpcomingAgenda(rol !== 'admin')` y pasa `query` a cada fila.
- [ ] **Paso 4: Ejecutarlos.** Pasan todos los anteriores. También `bun run lint && bun run build`.
- [ ] **Paso 5: Commit.** `git commit -m "Muestra las citas por reprogramar en cada día no laborable"`.

### Task 6: Verificación final

**Files:**
- Create: `e2e-local/horario/real.mjs`
- Modify: `e2e-local/README.md`, `.claude/docs/recomendaciones-para-backend.md` si aparece algo nuevo

- [ ] **Paso 1: Suite completa en desarrollo.** `node horario/run.mjs` y `node inicio/run.mjs`. Pasan todos.
- [ ] **Paso 2: Suite en build.** `bun run build && bunx vite preview --port 4173`, y luego
  `E2E_BASE=http://localhost:4173 node horario/run.mjs`. Pasan todos.
- [ ] **Paso 3: Guardar el estado del horario.** Copiar la salida de
  `select id, dia_semana, hora_inicio, hora_fin from business_hours order by id` para compararla al final.
- [ ] **Paso 4: Recorrido real de solo lectura.** `node horario/real.mjs` entra con los tres roles, abre ambas pantallas
  y falla ante cualquier método distinto de `GET`, salvo login y logout.
- [ ] **Paso 5: Comparar el horario.** Repetir la consulta del Paso 3. Debe coincidir exactamente.
- [ ] **Paso 6: Revisión visual.** Capturas a 390 px y 1280 px, en tema claro y oscuro.
- [ ] **Paso 7: Cierre.** `bun run lint && bun run build` sin errores. Revisar la coordinación. Sin commit si solo
  cambiaron archivos ignorados o de coordinación.
- [ ] **Paso 8: Revisión final.** Un revisor independiente (subagente) revisa todo el conjunto de la rama contra el spec.
  Aplicar lo bloqueante, preguntar lo dudoso y entregar al usuario para que pruebe. **No integrar en `main`.**
