# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@../backend/.claude/docs/TITULACION.md
@../backend/.claude/docs/API.md

# Frontend — Consultorio Dr. Freddy Pin P.

SPA en React que consume la API REST del backend Laravel (`../backend`).
Los archivos importados arriba son la fuente de verdad del proyecto (alcance, RF, permisos) y del contrato de la API.
**No copiarlos aquí**: si falta algo de la API, revisar `../backend` (rutas, FormRequests, Resources) o la colección Bruno en `../backend/bruno/`.

## Flujo de trabajo

### Al iniciar una sesión

1. Lee con prioridad el log más reciente de `.claude/docs/sesiones/`, si existe. Úsalo como contexto, pero el código y el historial de Git prevalecen si hay diferencias.
2. Lee los archivos de coordinación del backend, si existen, y avísame si hay entradas `Pendiente`. No las apliques sin mi aprobación.

### Al terminar una tarea

1. Ejecuta `bun run lint` y `bun run build` (y los tests, si existen) y corrige cualquier error.
2. Revisa si la tarea afecta al backend y regístralo según "Coordinación con el backend". Indica qué registraste; si no hubo nada, escribe: `Coordinación: sin cambios`.
3. Haz los commits según "Commits".
4. Si la tarea fue grande (un módulo, un flujo completo o varias tareas seguidas), envíame una notificación por Telegram con un resumen corto: qué se aplicó, qué tests pasaron, los commits, y las decisiones pendientes o supuestos que tomaste.
   - Usa el mecanismo de Telegram que ya esté configurado en el proyecto o el entorno.
   - Si no existe ninguno, no inventes uno: deja el resumen en el log de la sesión y dime que no pudiste notificar.
   - Para cambios pequeños (un texto, un color, un typo) no notifiques.

### Al cerrar una sesión

Cuando yo diga "termina la sesión", "cierra la sesión" o algo equivalente (o cuando la tarea pida dejar la sesión documentada):

1. Revisa si queda algo por registrar en los archivos de coordinación.
2. Crea un log en `.claude/docs/sesiones/` con el nombre `AAAA-MM-DD.md`, usando la fecha de hoy. Si ya existe, usa `AAAA-MM-DD-v2.md`, `-v3`, etc.
3. El log debe tener un máximo de 40 líneas, escritas en listas:
   - Qué se hizo (módulos, con hash de commit)
   - Decisiones tomadas y por qué
   - Pendiente / siguiente paso
4. Si quedan otros cambios sin commit, avísame y espera mis instrucciones.

### Commits

- Cambio grande (componente nuevo, flujo completo): un commit propio con mensaje claro.
- Cambios pequeños (un mensaje, un texto, un toast): agrúpalos en un solo commit cuando haya varios archivos modificados, no uno por cada cambio.
- **Nunca hagas `git push`.** Los push los hago yo.
- Incluye en cada commit el código y lo pendiente de `.claude/docs/` (logs de sesiones y archivos de coordinación), por ejemplo `git add <archivos del código> .claude/docs/`.
- No hagas un commit solo para guardar logs o archivos de coordinación: si todo el trabajo ya tiene commit, déjalos sin commit y entrarán en el siguiente.
- Antes de confirmar, revisa con `git status` que no quede ningún log ni archivo de coordinación sin commit. Si hay archivos que no son del trabajo actual ni de `.claude/docs/`, no los incluyas, avísame y espera mis instrucciones.
- No hagas commit en `../backend`: ese repositorio es del backend. Déjalo modificado y avísame.

## Skills

- Cuando uses una skill, avísame al inicio qué skill vas a usar y por qué.
- Para cambios pequeños (un texto, un color, un typo) no uses brainstorming ni planificación; hazlo directo.

## Stack

- React 19 + TypeScript + Vite. Gestor de paquetes: **bun**.
- Librerías en uso:
  - Rutas: React Router.
  - Datos del servidor: TanStack Query (caché, loading, errores, invalidación tras mutaciones).
  - Formularios: react-hook-form + zod.
  - UI: Tailwind CSS 4 + shadcn/ui (`radix-ui`, `lucide-react`, `sonner`).
  - Tablas: TanStack Table v9. Calendario de la agenda: FullCalendar 7 (`temporal-polyfill`). Gráficos: Recharts.
  - Fechas: date-fns con locale `es`.
- No agregar otras dependencias sin preguntar.

## Comandos

```bash
bun install
bun run dev                          # Vite en http://localhost:5173 (necesita el backend en :8000)
bun run lint                         # eslint .
bun run build                        # tsc -b (TS 7) && vite build; también revisa los tipos de los tests
bun test                             # runner de bun; tests junto al código (*.test.ts)
bun test src/lib/money.test.ts       # un solo archivo
bun test -t "texto del nombre"       # un solo test por nombre
```

- Los tests son unitarios, de lógica pura (sin DOM). `bun:test` se tipa a mano en `src/test/bun-test.d.ts` (no hay `@types/bun`): si usas un matcher nuevo, agrégalo ahí o fallará `bun run build`.
- CI: `.github/workflows/ci.yml` corre lint, build y tests en GitHub Actions en cada push (bun fijado a 1.4.4; si se actualiza bun, cambiarlo ahí).
- `e2e-local/` (ignorada por git, con su propia instalación): scripts locales de Playwright con la API simulada; ver su `README.md`. No forma parte de la verificación obligatoria.

## Estructura

```
src/
  lib/        cliente API, utilidades (fechas, formato)
  types/      tipos de la API
  auth/       contexto de sesión, login, rutas protegidas
  theme/      proveedor de tema (claro/oscuro/sistema) y selector
  layouts/    layout con menú lateral según rol
  features/   un módulo por carpeta: patients/, appointments/, schedule/, users/ ...
  components/ componentes compartidos (ui/ para shadcn, data-table/, event-calendar/)
```

## Arquitectura

- Proveedores (`src/main.tsx`): `ThemeProvider` → `QueryClientProvider` → `BrowserRouter` → `AuthProvider` → `TooltipProvider` → `App`. Todas las rutas están en `src/App.tsx`, anidadas en `RequireAuth` (sesión y roles) y `AppLayout`; la agenda se carga con `lazy` para no descargar FullCalendar hasta abrirla.
- Cada módulo de `features/` tiene un `api.ts` con sus claves (`patientKeys`, `reportKeys`…), los hooks `useQuery`/`useMutation` y la invalidación. Las pantallas no llaman a `api` directamente.
- Las claves de consulta cuelgan del recurso del que dependen, no del módulo que las usa: los reportes de ingresos y el dashboard usan `['payments', …]` y la disponibilidad `['schedule', …]`, para que las mutaciones de pagos o de bloqueos los refresquen solas. Al agregar una consulta derivada, colgarla del recurso que la cambia.
- Avisos de error (`src/lib/query-client.ts`): toast global salvo 401, 422 y 429. Una consulta o mutación se excluye con `meta`: `handledStatuses: [409]` (la pantalla muestra ese código), `silent: true` (el error se muestra junto al dato) o `notifyOnce: true` (consultas con `refetchInterval`: un solo aviso por racha de fallos). Solo se reintentan fallos de conexión y 5xx.
- `ApiError.body` trae el cuerpo completo del error (p. ej. `codigo`, `citas_pendientes`) para los 409/422 con datos extra.
- Archivos: los PDF se piden con `api.blob` (los enlaces directos no llevan el token) y se abren con `src/lib/open-pdf.ts`; las subidas van con `api.upload` (FormData).
- Volver a la misma vista: `features/*/navigation.ts` (pacientes, citas, consultas) pasan por `location.state` la pantalla de origen y la URL de la tabla con su página, filtros y orden. Los enlaces nuevos hacia fichas o formularios deben conservar ese estado.
- El Inicio (`features/home/HomePage.tsx`) muestra una pantalla distinta por rol (`AdminHome`, `DoctorHome`, `SecretaryHome`).

## Conexión con la API

- URL base en `.env`: `VITE_API_URL=http://localhost:8000/api` (el backend corre con `php artisan serve`; CORS ya permite `http://localhost:5173`).
- Un solo cliente HTTP (`src/lib/api.ts`) que agrega `Accept: application/json` y `Authorization: Bearer <token>`.
- Token y usuario en `localStorage` (Sanctum con token Bearer, vence a las 8 h; `expires_at` viene en el login).
- **401** en cualquier petición → borrar sesión y redirigir a `/login`.
- **403** → mensaje "No tiene permiso" (no debería pasar si los menús se ocultan bien).
- **422** → mostrar `errors.campo[0]` bajo cada campo del formulario (los mensajes ya vienen en español).
- Tipos TypeScript de las respuestas en `src/types/`, escritos a partir de `API.md` (mismos nombres de campos, en español).
- Errores de la API: `ApiError` de `src/lib/api.ts`; errores 422 → `applyApiErrors(error, form.setError)` (`src/lib/form-errors.ts`). Los errores generales (sin conexión, 403, 5xx) ya muestran un toast global desde `src/lib/query-client.ts`.

## Roles y rutas

- Rutas protegidas: sin sesión → `/login`.
- Menú y rutas según `user.rol` (`admin`, `medico`, `secretaria`), siguiendo la tabla de permisos de `API.md`:
  - admin: usuarios, tipos de consulta, horario y bloqueos, pagos (solo lectura), reportes.
  - secretaria: pacientes, agenda/citas, pagos y cierre de caja, reportes de ingresos; horario y bloqueos solo lectura.
  - medico: pacientes (lectura), historia clínica, consultas y embarazos, agenda (cambiar estados), horario y bloqueos, reportes.
  - El reporte de disponibilidad es solo para admin y médico.
- Ocultar botones de acciones no permitidas; el backend igual valida.
- Menú y permisos de rutas: un solo lugar, `src/layouts/navigation.ts` (`NAV_ITEMS`; `App.tsx` toma los roles con `navItem(ruta).roles`). Las subrutas más restringidas que su módulo (crear/editar, historia clínica) llevan su propio `RequireAuth roles={[…]}` en `App.tsx`. Permisos de botones: `can.*` en `src/auth/permissions.ts`.

## Interfaz

- Todo el texto en **español** (Ecuador). Fechas `dd/MM/yyyy` en pantalla y `yyyy-MM-dd` hacia la API; horas en 24 h.
- Responsiva (PC y móvil): la secretaria usa PC y el médico puede revisar la agenda en el móvil.
- Clara y simple: priorizar que funcione y sea estable antes que lo vistoso.
- Estados de carga, vacío y error en cada listado.

## Sistema de diseño (obligatorio)

- **Todos** los colores, radios y tipografía se definen en un solo archivo: `src/index.css` (variables de tema de shadcn/ui en `:root` = claro y `.dark` = oscuro, expuestas en `@theme inline`).
- En los componentes, usar **solo clases semánticas**: `bg-background`, `text-foreground`, `bg-card`, `bg-primary`, `text-primary-foreground`, `bg-muted`, `text-muted-foreground`, `border-border`, `bg-destructive`, `text-success`, `bg-warning`, `bg-overlay`, `bg-sidebar`...
- **Prohibido** usar colores directos (`bg-blue-500`, `text-gray-700`, `bg-black/10`, `#hex`, `oklch(...)`, valores arbitrarios `bg-[...]`) en componentes, incluidos los de `components/ui/` al agregarlos con shadcn.
- Si hace falta un color nuevo (p. ej. un estado de cita), crear el token en `src/index.css` con valor claro y oscuro, y usarlo por su nombre. Cambiar la paleta debe requerir editar solo ese archivo.
- Tema: `src/theme/` (Claro / Oscuro / Sistema, clave `tema` en localStorage). El script de `index.html` aplica la clase `.dark` antes del primer render; si se cambia la clave, cambiarla en ambos lados.

## Tablas de datos

Usar siempre `src/components/data-table/` (TanStack Table v9, ver ejemplo en `features/patients/PatientsPage.tsx`).

- `useTableParams(FILTROS)` guarda página, `per_page` (5/10/20/50), `sort` y filtros en la URL.
- Paginación, orden y filtros se hacen **en el backend**. Solo marcar `enableSorting` o agregar un filtro si API.md lo admite para ese endpoint; si no, avisar qué falta en el backend (no simularlo en el front).
- Columna "Opciones" siempre visible con `TableActionButton` (solo ícono + tooltip); las filas no son clicables.
- Confirmaciones con `ConfirmDialog` (AlertDialog): eliminar indica qué registro se borra; guardar una edición pide confirmación antes de enviar y, si se cancela, conserva lo escrito.

## Notas técnicas

- shadcn/ui (estilo `radix-nova`): agregar componentes con `bunx --bun shadcn@latest add <nombre>`. Su `sonner.tsx` usa `@/theme/useTheme` (no instalar `next-themes`).
- TypeScript lado a lado: `typescript` apunta a `@typescript/typescript6` (API para typescript-eslint) y `@typescript/native` es TS 7 (el `tsc` del build). No “arreglar” este alias.

## Orden de trabajo

- Hecho: base (sesión, rutas, layout), pacientes, agenda, historia clínica, consultas, embarazos, horario y bloqueos, usuarios y perfil, tipos de consulta, notificaciones, pagos y cierre de caja, reportes (ingresos, disponibilidad, dashboard) e Inicio por rol.
- Pendiente: lo que siga sin marcar en `TITULACION.md` y el log de sesión más reciente (p. ej. reportes de pacientes y de citas por período, auditoría de accesos), a medida que aparezca en `API.md`.

No implementar pantallas contra endpoints que aún no existen en `API.md`.

## Coordinación con el backend

### Archivos

- Yo escribo en (repo del frontend):
  - `.claude/docs/cambios-para-backend.md`: cambios ya hechos que afectan al backend.
  - `.claude/docs/recomendaciones-para-backend.md`: problemas, sugerencias, decisiones pendientes y datos que falten en el contrato (p. ej. un campo que necesite una pantalla o el enlace de una notificación).
- Yo leo (repo del backend):
  - `../backend/.claude/docs/cambios-para-frontend.md`
  - `../backend/.claude/docs/recomendaciones-para-frontend.md`

### Registro automático

No esperes a que yo te lo pida. Antes de dar por terminada una tarea, revisa si afecta al backend:

- Si hiciste un cambio que afecta al backend, regístralo en `cambios-para-backend.md`.
- Si detectaste un problema, una mejora o algo que falta o no te sirve del contrato del backend, regístralo en `recomendaciones-para-backend.md` como `Pendiente`. No lo corrijas por tu cuenta.

### Formato de cambios

```markdown
## AAAA-MM-DD - Título breve
**Estado:** Pendiente

- Qué cambió:
- Endpoints o datos afectados:
- Qué debe hacer el backend:
- Commit relacionado:
```

### Formato de recomendaciones

```markdown
## AAAA-MM-DD - Título breve
**Estado:** Pendiente
**Detectado en:** módulo o tarea

### Problema
Qué ocurre, dónde ocurre y cómo afecta al usuario o al sistema.

### Opciones
Cada opción con sus ventajas y desventajas. Indica cuál es la recomendada y por qué.

### Al implementarlo
Cambios necesarios, tests y documentación que se debe actualizar.
```

### Reglas

- Usa estos estados: `Pendiente`, `Aprobado`, `Aplicado` o `Descartado`.
- En los archivos del backend, cambia solo el estado de la entrada que atendiste:
  - `Aplicado`: indica la fecha y el hash del commit del frontend.
  - `Descartado`: indica el motivo.
- Los archivos del backend se modifican pero no se commitean desde aquí (ver "Commits").
- `API.md` sigue siendo la referencia oficial de la API.

### Palabras clave

- `revisa coordinación`: lee los archivos del backend y muéstrame las entradas `Pendiente`.
- `avisa al otro proyecto`: registra en `cambios-para-backend.md` los cambios hechos que le afecten.
- `recomienda al otro proyecto`: registra en `recomendaciones-para-backend.md` el problema o la sugerencia.
- `aplica pendiente`: aplica la entrada que yo indique y actualiza su estado al terminar.
- `descarta pendiente`: marca la entrada que yo indique como `Descartado`, con el motivo.