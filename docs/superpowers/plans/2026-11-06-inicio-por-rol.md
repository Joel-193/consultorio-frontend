# Inicio por rol — Plan de implementación

> **Estado (2026-11-12):** ejecutado e integrado en `main`; casillas marcadas al cerrar la sesión según el historial de commits y los archivos entregados (no se re-verificó paso a paso).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Reemplazar el saludo de Inicio por una pantalla propia para médico, secretaria y admin.

**Architecture:** `HomePage` elige un componente por rol. Médico y secretaria comparten `useTodayAgenda` y la lista
`TodayAppointments`; el médico agrega contadores y `NextPatientCard`. La acción de cambiar estado sale de
`AppointmentSheet` a un diálogo reutilizable.

**Tech Stack:** React 19, TypeScript, TanStack Query 5.105, React Router, shadcn/ui, Tailwind (ya instalados).

**Spec:** `docs/superpowers/specs/2026-11-06-inicio-por-rol-design.md`

## Global Constraints

- Sin dependencias nuevas, sin gráficos y sin cambios en `../backend`.
- Solo clases semánticas de `src/index.css`; texto en español; fechas `dd/MM/yyyy` y horas de 24 h.
- `bun run lint` y `bun run build` sin errores al terminar cada tarea.
- Un commit por tarea, con mensaje claro, en la rama `feature/inicio-por-rol`, para poder revertir una sola.
- **Pruebas sin escribir en la base de datos:** las mutaciones se simulan con `page.route`.

## Cómo se prueba

El proyecto no tiene ejecutor de pruebas y no se agrega ninguno a sus dependencias. Se prueba en Chromium con
Playwright, con scripts en `e2e-local/`, carpeta ignorada por git con su propio `package.json` y un README para
repetirlos más adelante:

- Toda la API se simula con `page.route` y la sesión se escribe en `localStorage`.
- `page.clock` fija la hora en `America/Guayaquil` y adelanta los intervalos.
- La Tarea 5 agrega un recorrido real de solo lectura contra el backend.

Cada caso se ejecuta al terminar su tarea y otra vez completo en la Tarea 5.

## Review Focus

1. Falla un refresco de fondo con la lista ya cargada → la lista sigue visible, sin pantalla de error (caso R4).
2. Mientras está abierto el diálogo «No asistió», otro equipo atiende esa cita y la tarjeta cambia → el diálogo sigue
   apuntando a la cita con la que se abrió (caso M5).
3. La tarjeta pasa a otra paciente → nunca se ven las alergias de la anterior durante la carga (caso A3).
4. La pestaña queda abierta de un día para otro → pide y muestra el día nuevo (caso R5).
5. El navegador está en otra zona horaria → «Retrasada» usa la hora del consultorio (caso T4).

---

### Task 1: Volver a Inicio

**Files:**
- Modify: `src/features/appointments/navigation.ts`, `src/features/appointments/AppointmentFormPages.tsx:20,30,56,64`
- Modify: `src/features/patients/navigation.ts`, `src/features/patients/PatientDetailPage.tsx:39-40`, `src/features/patients/PatientFormPages.tsx:20,41`
- Modify: `src/features/consultations/navigation.ts`
- Modify: `src/features/appointments/AppointmentSheet.tsx` (enlace «Ver ficha del paciente»)

**Interfaces:**
- Produces: `useAppointmentNav(): { from: string; backLabel: string }`, que reemplaza `fromList`.
- Produces: `usePatientNav(): { from?: string; list: string; listLabel: string }`.
- Produces: `backLabel('/') === 'Inicio'` en `consultations/navigation.ts`.

- [x] **Paso 1: Aceptar `/` como origen.** Comparar con igualdad exacta `value === '/'`, nunca `startsWith('/')`, porque
  aceptaría cualquier ruta. En `useClinicalNav`, `list` también acepta `/`, para que volver de una consulta a la ficha no
  pierda el origen.
- [x] **Paso 2: Usar las etiquetas.** Cambiar los `label` fijos («Pacientes», «Agenda») por `listLabel` y `backLabel`.
- [x] **Paso 3: Pasar el origen desde el panel.** En `AppointmentSheet`, «Ver ficha del paciente» recibe `state={{ list: from }}`.
- [x] **Paso 4: Verificar en el navegador.**
  - Con estado `/`: las tres pantallas dicen «Inicio» y vuelven a `/`.
  - Sin estado: dicen «Agenda» y «Pacientes», como hoy.
  - Con `from: '//evil.com'`: se ignora.
- [x] **Paso 5:** `bun run lint && bun run build` sin errores.

### Task 2: Diálogo de cambio de estado reutilizable

**Files:**
- Create: `src/features/appointments/AppointmentStatusDialog.tsx`
- Modify: `src/features/appointments/AppointmentSheet.tsx:26-34,71-76,92-113,220-250`

**Interfaces:**
- Produces: `type NuevoEstado`, `ACCIONES` (exportados desde el archivo nuevo).
- Produces: `AppointmentStatusDialog({ appointment: Appointment, estado: NuevoEstado | null, onClose: () => void })`.
  `estado === null` significa cerrado. Es dueño de `observaciones`, `error` y la mutación.

- [x] **Paso 1: Mover la lógica sin cambiarla.** Mover `ACCIONES`, `confirm`, el estado y `ConfirmDialog` al archivo nuevo.
  Las observaciones se reinician con las de la cita cada vez que se abre.
- [x] **Paso 2: Usarlo desde el panel.** `AppointmentSheet` conserva solo `pending` y los botones.
- [x] **Paso 3: Verificar que el panel sigue igual (caso D1).** D1 se ejecuta **antes** del cambio para fijar la línea
  base y **después** para compararla. No se sigue a la Tarea 3 hasta que Agenda funcione igual.
- [x] **Paso 4:** `bun run lint && bun run build` sin errores.

### Task 3: Consulta de hoy, lista, secretaria y admin

**Files:**
- Modify: `src/features/appointments/api.ts`, `src/layouts/navigation.ts`, `src/features/home/HomePage.tsx`, `src/lib/query-client.ts`, `src/lib/dates.ts`
- Create: `src/features/home/TodayAppointments.tsx`, `SecretaryHome.tsx`, `AdminHome.tsx`, `TodayHeader.tsx`

**Interfaces:**
- Consumes: `AppointmentSheet` y `useAppointmentNav` / `usePatientNav` de la Tarea 1.
- Produces: `useTodayAgenda(): UseQueryResult<Agenda>`, con clave `appointmentKeys.agenda(hoy, hoy)`,
  `refetchInterval: 60_000`, `refetchOnWindowFocus: true` y sin `placeholderData`.
- Produces: `TodayAppointments({ query: UseQueryResult<Agenda>; showPhone?: boolean })`.
- Produces: `TodayHeader({ actions?: ReactNode })`.
- Produces: `NavItem.description?: string`.

- [x] **Paso 1: Escribir `useTodayAgenda`.**
  - Usar la clave existente, para que `useAfterChange` y `useCreateConsultation` ya la invaliden.
  - No activar `refetchIntervalInBackground`: su valor por defecto ya pausa el intervalo con la pestaña oculta.
  - Calcular `hoy` con `todayApi()` en cada render.
  - Leer `dataUpdatedAt` dentro del hook para volver a renderizar en cada refresco. Sin eso, si los datos no cambian,
    ni «Retrasada» ni el cambio de día se actualizarían. Dejar un comentario que lo explique.
- [x] **Paso 1b: Aviso único.** `meta: { notifyOnce: true }` en `useTodayAgenda`. En `QueryCache`, `onError` omite el
  aviso si esa consulta ya avisó en esta racha y `onSuccess` reinicia la racha. Las demás consultas no cambian.
- [x] **Paso 2: Escribir `TodayAppointments`.**
  - Nota con `query.isRefetchError`: «Sin conexión» si `error.status === 0`; si no, «No se pudo actualizar»; más
    `· datos de las HH:MM`, con `dataUpdatedAt` en la zona del consultorio.
  - Orden de decisión: si hay `query.data`, mostrar datos; si no, carga o `ErrorState`. Así un refresco fallido no borra la lista.
  - Aviso si `bloqueos.find((b) => b.dia_completo)`.
  - Lista vacía: `EmptyState`, con el motivo del bloqueo cuando exista.
  - Cada fila: botón «Ver detalle» que abre `AppointmentSheet` con `duration={duracion_cita}` y `from="/"`.
  - `showPhone` muestra el teléfono. **Nunca mostrar motivo ni observaciones en esta lista.**
  - Marca `DeletedPatientBadge` si `patient.deleted_at`.
- [x] **Paso 3: Escribir `SecretaryHome`.** `TodayHeader` con enlaces a `/appointments/new` (`state={{ from: '/' }}`) y
  `/patients/new` (`state={{ list: '/' }}`), más `TodayAppointments showPhone`.
- [x] **Paso 4: Escribir `AdminHome`.** Saludo actual y tarjetas desde `itemsForRol('admin')` sin `/`. Agregar `description`
  en `NAV_ITEMS` para Usuarios, Horario de atención y Días no laborables.
- [x] **Paso 5: Escribir `HomePage`.** Elegir por `user.rol`, con un marcador simple para el médico hasta la Tarea 4.
- [x] **Paso 6: Verificar:** S1–S4, V1–V2, B1–B3, R1–R5, R4b, R4c, R7, C1.
- [x] **Paso 7:** `bun run lint && bun run build` sin errores.

### Task 4: Médico: contadores y próxima paciente

**Files:**
- Create: `src/features/home/DoctorHome.tsx`, `src/features/home/NextPatientCard.tsx`
- Modify: `src/features/home/HomePage.tsx`

**Interfaces:**
- Consumes: `useTodayAgenda` y `TodayAppointments` (Tarea 3); `AppointmentStatusDialog` (Tarea 2); `useMedicalHistory`.
- Produces: `NextPatientCard({ cita: Appointment | undefined })`.

- [x] **Paso 1: Escribir `DoctorHome`.**
  - Contadores según el spec, con la línea «N no asistió» solo si N > 0.
  - `const proxima = citas.find((c) => c.estado === 'programada')`.
  - Mientras la agenda carga: esqueletos, sin mostrar contadores en 0.
- [x] **Paso 2: Escribir `NextPatientCard`.**
  - `retrasada = cita.hora < nowInZone().time`.
  - `useMedicalHistory(cita.patient.id)`, con `key={cita.id}` desde el padre.
  - Estados de alergias según el spec, con reintento propio y sin usar datos anteriores.
  - «Registrar consulta» solo si `can.editClinical(user?.rol, cita.patient)`.
  - «Ver ficha» con `state={{ list: '/' }}`.
  - «No asistió» solo si `retrasada`.
- [x] **Paso 3: Fijar la cita del diálogo.** Guardar en estado la `Appointment` con la que se abrió y pasarle esa al
  diálogo, no la `cita` actual. El diálogo vive en `DoctorHome`, fuera del `key` de la tarjeta, para que no se cierre si
  la tarjeta cambia.
- [x] **Paso 4: Verificar:** A1–A4, E1–E3, T1–T4, M1–M5, V3, R6, H1, C2.
- [x] **Paso 5:** `bun run lint && bun run build` sin errores.

### Task 5: Verificación completa y cierre

- [x] **Paso 1:** ejecutar todos los casos de la tabla, con `page.route` y `page.clock`.
- [x] **Paso 2:** recorrido real, solo de lectura, con los tres roles contra el backend y los datos de prueba.
- [x] **Paso 3:** revisar a 390 px y en tema oscuro: sin desborde horizontal y con colores por tokens.
- [x] **Paso 4:** `bun run lint && bun run build` sin errores.
- [x] **Paso 5:** informar los resultados caso por caso y lo señalado por el revisor independiente.

## Casos de prueba

### Los cinco casos pedidos

| Caso | Preparación | Resultado esperado |
|---|---|---|
| **Alergias que fallan** | | |
| A1 | `history` responde 500 | Tras los reintentos automáticos: «No se pudieron cargar las alergias» y «Reintentar». **No** aparece «Sin alergias registradas». Hora, motivo y botones siguen disponibles |
| A2 | Después de A1, `history` responde 200 y se pulsa «Reintentar» | Aparece «Penicilina» y el error desaparece |
| A3 | Dos pacientes con alergias distintas; la primera pasa a atendida y la respuesta de `history` se retrasa | Se ve el esqueleto, nunca las alergias de la anterior |
| A4 | `alergias: null` y otra con `id: null` | «Sin alergias registradas» en ambas |
| **Paciente eliminada** | | |
| E1 | Médico; próxima con `deleted_at`, retrasada | Marca «Eliminado»; sin «Registrar consulta»; con «Ver ficha» y «No asistió»; alergias visibles |
| E2 | Pulsar «Ver ficha» en E1 | Ficha en solo lectura; «Volver» dice «Inicio» y regresa a `/` |
| E3 | Abrir «Ver detalle» en E1 | Sin «Registrar consulta», como hoy |
| S4 | Secretaria; cita con `deleted_at` | Marca «Eliminado»; el panel no enlaza a la ficha |
| **Día bloqueado** | | |
| B1 | Bloqueo `dia_completo` hoy, sin citas | Aviso con el motivo y estado vacío, en médico y secretaria |
| B2 | Bloqueo `dia_completo` hoy, con citas | Aviso **y** lista completa; contadores y tarjeta funcionan |
| B3 | Bloqueo parcial (`dia_completo: false`) | Sin aviso |
| **Lista vacía** | | |
| V1 | Secretaria, `citas: []` | «No hay citas hoy»; «Nueva cita» y «Nuevo paciente» siguen visibles |
| V2 | `agenda` responde 500, sin datos previos | `ErrorState` con «Reintentar», sin lista vacía engañosa |
| V3 | Médico, `citas: []` | Contadores en 0; «No quedan citas pendientes hoy»; **0** llamadas a `history` |
| **Paciente retrasada** | | |
| T1 | Cita 10:30, reloj 10:29 y 10:30 | Sin «Retrasada» y sin «No asistió» |
| T2 | Cita 10:30, reloj 10:31 | Con «Retrasada» y «No asistió»; sigue siendo la próxima |
| T3 | Reloj 10:30 y adelantar 60 s, con `agenda` idéntica | Cambia a «Retrasada» sin recargar |
| T4 | Reloj 10:31 en Guayaquil y navegador en otra zona (`timezoneId`) | Igual que T2, usando la hora del consultorio |
| M1 | En T2, pulsar «No asistió» y luego «Volver» | Sin `PATCH`; nada cambia |
| M2 | En T2, confirmar con observaciones | `PATCH` con `{ estado: 'no_asistio', observaciones }`; toast «Cita marcada como «no asistió».» |
| M3 | Después de M2 | Nuevo `GET agenda` sin esperar los 60 s; contadores y lista actualizados; la tarjeta pasa a la siguiente |
| M4 | `PATCH` responde 422 | Error bajo el campo; el diálogo sigue abierto |
| M5 | Con el diálogo abierto, un refresco trae otra próxima paciente | El diálogo sigue nombrando a la original y el `PATCH` va a su id |

### Refresco, privacidad y regresión

| Caso | Preparación | Resultado esperado |
|---|---|---|
| R1 | Pestaña visible; adelantar 3 min | 3 `GET agenda` |
| R2 | `visibilityState` oculto; adelantar 3 min | 0 `GET agenda` |
| R3 | Volver a visible | 1 `GET agenda` inmediato; el intervalo continúa |
| R4 | Lista cargada; 3 refrescos seguidos fallan sin conexión | La lista sigue visible; un solo aviso global; nota «Sin conexión · datos de las HH:MM» |
| R4b | Después de R4, un refresco funciona | La nota desaparece; si vuelve a fallar, hay un aviso nuevo |
| R4c | Lista cargada; el refresco responde 500 | Nota «No se pudo actualizar · datos de las HH:MM» |
| R5 | Adelantar el reloj de 23:59 a 00:00 con la pestaña visible | `GET agenda` con la fecha nueva; encabezado y lista del día nuevo |
| R6 | Registrar consulta desde la tarjeta (`POST` simulado) | Al volver a `/`, contadores y lista ya actualizados |
| R7 | Cancelar desde «Ver detalle» | Nuevo `GET agenda` inmediato; la cita sale de la lista y del total |
| S1 | Secretaria, motivo con texto marcador | El texto no está en el DOM de la lista; sí en «Ver detalle» |
| S2 | Secretaria | 0 llamadas a `history` |
| S3 | «Nueva cita» y «Nuevo paciente» | «Volver» dice «Inicio»; al guardar, regresan a `/` |
| H1 | Médico con 5 citas | Exactamente 1 llamada a `history`, de la próxima paciente |
| C1 | Admin | Tres tarjetas con enlace y 0 llamadas a `agenda` |
| C2 | Con `no_asistio` y `atendida` | Total, atendidas, pendientes y «N no asistió» cuadran |
| D1 | Desde Agenda y Listado de citas: abrir el panel | Sus acciones y diálogos funcionan igual; «Volver» sigue diciendo «Agenda» o «Listado de citas» |
