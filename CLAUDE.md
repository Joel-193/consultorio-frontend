@../backend/.claude/docs/TITULACION.md
@../backend/.claude/docs/API.md

# Frontend — Consultorio Dr. Freddy Pin P.

SPA en React que consume la API REST del backend Laravel (`../backend`).
Los archivos importados arriba son la fuente de verdad del proyecto (alcance, RF, permisos) y del contrato de la API.
**No copiarlos aquí**: si falta algo de la API, revisar `../backend` (rutas, FormRequests, Resources) o la colección Bruno en `../backend/bruno/`.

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

## Conexión con la API
- URL base en `.env`: `VITE_API_URL=http://localhost:8000/api` (el backend corre con `php artisan serve`; CORS ya permite `http://localhost:5173`).
- Un solo cliente HTTP (`src/lib/api.ts`) que agrega `Accept: application/json` y `Authorization: Bearer <token>`.
- Token y usuario en `localStorage` (Sanctum con token Bearer, vence a las 8 h; `expires_at` viene en el login).
- **401** en cualquier petición → borrar sesión y redirigir a `/login`.
- **403** → mensaje "No tiene permiso" (no debería pasar si los menús se ocultan bien).
- **422** → mostrar `errors.campo[0]` bajo cada campo del formulario (los mensajes ya vienen en español).
- Tipos TypeScript de las respuestas en `src/types/`, escritos a partir de `API.md` (mismos nombres de campos, en español).

## Roles y rutas
- Rutas protegidas: sin sesión → `/login`.
- Menú y rutas según `user.rol` (`admin`, `medico`, `secretaria`), siguiendo la tabla de permisos de `API.md`:
  - admin: usuarios, horario y bloqueos.
  - secretaria: pacientes, agenda/citas; horario y bloqueos solo lectura.
  - medico: pacientes (lectura), historia clínica, agenda (marcar atendida / no asistió), horario y bloqueos.
- Ocultar botones de acciones no permitidas; el backend igual valida.

## Interfaz
- Todo el texto en **español** (Ecuador). Fechas `dd/MM/yyyy` en pantalla y `yyyy-MM-dd` hacia la API; horas en 24 h.
- Responsiva (PC y móvil): la secretaria usa PC y el médico puede revisar la agenda en el móvil.
- Clara y simple: priorizar que funcione y sea estable antes que lo vistoso.
- Estados de carga, vacío y error en cada listado.

## Estructura
```
src/
  lib/        cliente API, utilidades (fechas, formato)
  types/      tipos de la API
  auth/       contexto de sesión, login, rutas protegidas
  layouts/    layout con menú lateral según rol
  features/   un módulo por carpeta: patients/, appointments/, schedule/, users/ ...
  components/ componentes compartidos (ui/ para shadcn)
```

## Orden de trabajo
1. Base: cliente API, tipos, login, sesión, rutas protegidas, layout con menú por rol.
2. Pacientes: listado con búsqueda y paginación, alta/edición, ficha.
3. Agenda: calendario (`/appointments/agenda`), crear cita con horarios libres (`/schedule/available-slots`), reprogramar, cambiar estado.
4. Historia clínica (médico).
5. Horario de atención y bloqueos (admin/médico); al crear un bloqueo, mostrar `citas_afectadas`.
6. Usuarios (admin).
7. Módulos nuevos (consultas, pagos, reportes, dashboard) a medida que aparezcan en `API.md`.

No implementar pantallas contra endpoints que aún no existen en `API.md`.
Tras cada paso: `bun run lint` y `bun run build` sin errores.
