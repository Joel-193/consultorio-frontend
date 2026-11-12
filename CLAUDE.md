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

- React 19 + TypeScript + Vite. Gestor de paquetes: **bun** (`bun install`, `bun run dev`, `bun run build`, `bun run lint`).
- Librerías previstas (instalar solo cuando se necesiten y con mi aprobación):
  - Rutas: React Router.
  - Datos del servidor: TanStack Query (caché, loading, errores, invalidación tras mutaciones).
  - Formularios: react-hook-form + zod.
  - UI: Tailwind CSS + shadcn/ui.
  - Fechas: date-fns con locale `es`.
- No agregar otras dependencias sin preguntar.

## Estructura

```
src/
  lib/        cliente API, utilidades (fechas, formato)
  types/      tipos de la API
  auth/       contexto de sesión, login, rutas protegidas
  theme/      proveedor de tema (claro/oscuro/sistema) y selector
  layouts/    layout con menú lateral según rol
  features/   un módulo por carpeta: patients/, appointments/, schedule/, users/ ...
  components/ componentes compartidos (ui/ para shadcn)
```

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
  - admin: usuarios, horario y bloqueos.
  - secretaria: pacientes, agenda/citas; horario y bloqueos solo lectura.
  - medico: pacientes (lectura), historia clínica, agenda (marcar atendida / no asistió), horario y bloqueos.
- Ocultar botones de acciones no permitidas; el backend igual valida.
- Menú y permisos de rutas: un solo lugar, `src/layouts/navigation.ts`. Permisos de botones: `src/auth/permissions.ts`.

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

Usar siempre `src/components/data-table/` (TanStack Table v9, ver ejemplo en `features/patients/PatientsPage.tsx`; la próxima es Usuarios del admin).

- `useTableParams(FILTROS)` guarda página, `per_page` (5/10/20/50), `sort` y filtros en la URL.
- Paginación, orden y filtros se hacen **en el backend**. Solo marcar `enableSorting` o agregar un filtro si API.md lo admite para ese endpoint; si no, avisar qué falta en el backend (no simularlo en el front).
- Columna "Opciones" siempre visible con `TableActionButton` (solo ícono + tooltip); las filas no son clicables.
- Confirmaciones con `ConfirmDialog` (AlertDialog): eliminar indica qué registro se borra; guardar una edición pide confirmación antes de enviar y, si se cancela, conserva lo escrito.

## Notas técnicas

- shadcn/ui (estilo `radix-nova`): agregar componentes con `bunx --bun shadcn@latest add <nombre>`. Su `sonner.tsx` usa `@/theme/useTheme` (no instalar `next-themes`).
- TypeScript lado a lado: `typescript` apunta a `@typescript/typescript6` (API para typescript-eslint) y `@typescript/native` es TS 7 (el `tsc` del build). No “arreglar” este alias.

## Orden de trabajo

1. Base: cliente API, tipos, login, sesión, rutas protegidas, layout con menú por rol.
2. Pacientes: listado con búsqueda y paginación, alta/edición, ficha.
3. Agenda: calendario (`/appointments/agenda`), crear cita con horarios libres (`/schedule/available-slots`), reprogramar, cambiar estado.
4. Historia clínica (médico).
5. Horario de atención y bloqueos (admin/médico); al crear un bloqueo, mostrar `citas_afectadas`.
6. Usuarios (admin).
7. Módulos nuevos (consultas, pagos, reportes, dashboard) a medida que aparezcan en `API.md`.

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