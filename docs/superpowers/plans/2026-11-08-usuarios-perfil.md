# Usuarios (admin), foto y perfil — Plan de implementación

> **Estado (2026-11-12):** ejecutado e integrado en `main`; casillas marcadas al cerrar la sesión según el historial de commits y los archivos entregados (no se re-verificó paso a paso).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** El admin gestiona las cuentas (crear admin/médico/secretaria, editar, desactivar/reactivar) en una tabla igual a la de Pacientes. Cada usuario tiene una foto opcional (iniciales por defecto) y una página «Mi perfil» para cambiar su foto y su contraseña. La regla de contraseña segura se activa con una variable de entorno.

**Architecture:** El backend (Laravel, `../backend`) agrega filtros y orden a `GET /users`, la columna `users.foto` (data URI en la BD, nullable), endpoints de foto y `PUT /me/password`, y una regla de contraseña configurable (`PASSWORD_STRICT`). El frontend agrega `features/users/` (tabla con `DataTable`, formulario de alta y edición), `features/profile/`, un `UserAvatar` compartido y una lista de requisitos de contraseña controlada por `VITE_PASSWORD_STRICT`.

**Tech Stack:** Laravel 12 + Pest + PostgreSQL · React 19 + TS + TanStack Query/Table + react-hook-form + zod + shadcn/ui.

**Spec:** pedido del usuario del 2026-11-08 (sin documento aparte). Decisiones tomadas en la sección siguiente.

## Decisiones

- **Foto en la base de datos** (pedido explícito): columna `users.foto` `text` nullable con un data URI (`data:image/jpeg;base64,...`). No se usa `storage:link` porque `/mnt/Archivos` es NTFS (fuseblk) y PHP no tiene GD para redimensionar.
- El navegador valida el **original** (PNG/JPG, ≤ 1 MB) y lo **recorta al centro y lo reduce a 256×256 JPEG** con `<canvas>` antes de subirlo (≈ 20 KB), así la lista no pesa. El backend vuelve a validar (`mimes:png,jpg,jpeg`, `max:1024`).
- Foto: endpoints propios con multipart (`POST`/`DELETE /users/{user}/photo`); PUT multipart no lo parsea PHP. Puede cambiarla el admin (cualquier usuario) o el propio usuario.
- Contraseña propia: `PUT /me/password` con `current_password`, `password`, `password_confirmation`. Revoca los **otros** tokens y conserva la sesión actual.
- Regla: `PASSWORD_STRICT=true` → mín. 8, mayúscula, minúscula, número y símbolo. `false` (desarrollo) → mín. 8 (la clave `password` del seeder sigue sirviendo). Front: `VITE_PASSWORD_STRICT` muestra solo los requisitos activos. Las dos variables deben coincidir; el backend es quien manda.
- Usuarios no se borran: «Desactivar» (`DELETE`) y «Reactivar» (`PUT activo=true`). El admin no puede desactivarse ni cambiar su rol (ya lo valida el backend; el front oculta esos controles en su propia fila).
- Sin rama ni commits hasta que el usuario lo pida.

## Global Constraints

- Texto en español (Ecuador); fechas `dd/MM/yyyy`; solo clases semánticas de color (`src/index.css`).
- Tabla con `src/components/data-table/` y `useTableParams`; paginación, orden y filtros en el backend.
- Columna «Opciones» con `TableActionButton`; confirmaciones con `ConfirmDialog`; editar pide confirmación.
- 422 → `applyApiErrors(error, form.setError)`.
- Sin dependencias nuevas.
- Backend: `vendor/bin/pint --dirty --format agent`; tests Pest sobre `tesis_test`; actualizar `API.md` y Bruno.

## Review Focus

- Archivo de 1 MB exacto, 1.1 MB, `.gif` o `.webp` renombrado → el front lo rechaza con un mensaje; si se salta el front, el backend responde 422 en `foto`.
- PNG con transparencia → al pasar a JPEG el fondo debe quedar blanco, no negro.
- El admin editándose a sí mismo → sin selector de rol ni switch de activo; el resto se guarda.
- Contraseña actual incorrecta → 422 en `current_password` («La contraseña actual no es correcta.»), sin cerrar la sesión.
- Cambiar la propia foto o el nombre → el avatar de la barra superior se actualiza sin recargar (sesión en `localStorage` incluida).

---

### Task 1: Backend — listado de usuarios con búsqueda, filtros y orden

**Files:**
- Create: `../backend/app/Http/Requests/IndexUserRequest.php` (mismo patrón que `IndexPatientRequest`)
- Modify: `../backend/app/Http/Controllers/UserController.php` (`index`)
- Test: `../backend/tests/Feature/Http/Controllers/UserControllerTest.php`

**Interfaces:**
- Produces: `GET /users?search=&rol=&activo=&sort=&per_page=&page=`. `search` busca en `nombre` y `email` (`ilike`). `rol` ∈ enum. `activo` ∈ `1|0`. `SORTABLE = ['nombre','email','rol','created_at']`. Orden por defecto: `nombre`.

- [x] **Step 1: Tests** — `filters users by search on name or email`, `filters by rol and activo`, `sorts by -created_at`, `respects per_page`, `returns 422 for an unknown sort column`.
- [x] **Step 2:** `php artisan test --compact --filter=UserControllerTest` → FAIL.
- [x] **Step 3:** Implementar `IndexUserRequest` (`authorize` = `viewAny`) y usarlo en `index`.
- [x] **Step 4:** Tests → PASS.

### Task 2: Backend — regla de contraseña configurable

**Files:**
- Modify: `../backend/config/auth.php` (`'password_strict' => env('PASSWORD_STRICT', false)`), `../backend/app/Providers/AppServiceProvider.php` (`Password::defaults(...)`), `../backend/.env.example`, `../backend/.env` (`PASSWORD_STRICT=false`)
- Test: `../backend/tests/Feature/Http/Controllers/UserControllerTest.php`

**Interfaces:**
- Produces: `Password::defaults()` = `Password::min(8)` o, si `config('auth.password_strict')`, `Password::min(8)->mixedCase()->numbers()->symbols()`. `StoreUserRequest`/`UpdateUserRequest` ya lo usan.

- [x] **Step 1: Tests** — con `config(['auth.password_strict' => true])`: `'secreta123'` → 422 en `password`; `'Secreta123!'` → 201. Con `false`: `'secreta123'` → 201. Los mensajes llegan en español (revisar `lang/es/validation.php` → claves `password.mixed`, `.numbers`, `.symbols`; agregarlas si faltan).
- [x] **Step 2–4:** FAIL → implementar → PASS.

### Task 3: Backend — foto de usuario

**Files:**
- Create: migración `add_foto_to_users_table` (`text('foto')->nullable()`), `../backend/app/Http/Controllers/UserPhotoController.php`, `../backend/app/Http/Requests/UpdateUserPhotoRequest.php`
- Modify: `User` (`#[Fillable]` + `foto`), `UserResource` (+ `foto`), `UserPolicy` (`updatePhoto(User $user, User $model): bool` = admin o él mismo), `routes/api.php`
- Test: `../backend/tests/Feature/Http/Controllers/UserPhotoControllerTest.php`

**Interfaces:**
- Produces: `POST /users/{user}/photo` (multipart, campo `foto`: `required|image|mimes:png,jpg,jpeg|max:1024`) → 200 `{data: User}` con `foto = "data:<mime>;base64,..."`. `DELETE /users/{user}/photo` → 200 `{data: User}` con `foto: null`. `User.foto: string|null` en todas las respuestas (`/me`, `/login`, `/users`).

- [x] **Step 1: Tests** — `admin uploads a photo for another user`, `user uploads own photo`, `secretaria cannot change another user's photo (403)`, `rejects a gif and a file over 1 MB (422 foto)`, `removes the photo`, `/me includes foto`. Usar `UploadedFile::fake()->createWithContent('a.png', <bytes de PNG 1×1>)` (sin GD, `fake()->image()` no sirve) y `->create('b.jpg', 1100, 'image/jpeg')` para el tamaño.
- [x] **Step 2–4:** FAIL → implementar → PASS. Mensajes 422 en español (`foto` → atributo «foto»).

### Task 4: Backend — cambiar la propia contraseña + docs

**Files:**
- Create: `../backend/app/Http/Requests/UpdatePasswordRequest.php`; método `updatePassword` en `AuthController`
- Modify: `routes/api.php` (`PUT /me/password`), `.claude/docs/API.md` (Usuarios: filtros, `foto`, foto, `/me/password`, `PASSWORD_STRICT`), `bruno/Users/*` (+ «Subir foto», «Cambiar contraseña»)
- Test: `../backend/tests/Feature/Http/Controllers/AuthControllerTest.php`

**Interfaces:**
- Produces: `PUT /me/password` `{current_password, password, password_confirmation}` → 204. Reglas: `current_password` → `required|current_password:sanctum` (mensaje «La contraseña actual no es correcta.»), `password` → `required|confirmed|different:current_password|Password::defaults()`. Borra los tokens distintos de `currentAccessToken()`.

- [x] **Step 1: Tests** — `changes the password and keeps the current token`, `revokes other tokens`, `422 when current password is wrong`, `422 when confirmation does not match`, `401 without token`.
- [x] **Step 2–4:** FAIL → implementar → PASS. `pint --dirty`; `php artisan test --compact` completo.

### Task 5: Frontend — base compartida (tipos, avatar, env, contraseña)

**Files:**
- Modify: `src/types/user.ts` (`foto: string | null`), `src/vite-env.d.ts` + `.env` + `.env.example` (`VITE_PASSWORD_STRICT=false`)
- Create: `src/components/UserAvatar.tsx`, `src/lib/password.ts`, `src/components/PasswordInput.tsx`, `src/lib/image.ts`
- Modify: `src/layouts/UserMenu.tsx` (usar `UserAvatar`; nueva opción «Mi perfil» → `/profile`), `src/auth/auth.ts` + `AuthProvider.tsx` (`updateUser(user: User): void` guarda en estado y en `localStorage`)

**Interfaces:**
- `initials(nombre: string): string` en `UserAvatar.tsx` — ignora títulos (`Dr.`, `Dra.`, `Lcdo.` = palabras que terminan en «.») y toma la primera letra de las dos primeras palabras restantes: «Dr. Freddy Pin P.» → `FP`.
- `<UserAvatar user={{nombre, foto}} size="sm" | "md" | "lg" className? />`: `<img>` redondo si hay `foto`; si no, iniciales sobre `bg-primary text-primary-foreground`.
- `PASSWORD_STRICT: boolean` (`import.meta.env.VITE_PASSWORD_STRICT === 'true'`), `passwordRules(): {id, label, test(v): boolean}[]` (solo «Mínimo 8 caracteres» si no es estricto; si lo es, las 5 de la imagen: mayúscula (A-Z), minúscula (a-z), número (0-9), símbolo (ej. ! @ # $ %)), `passwordSchema` (zod con los mismos refines).
- `<PasswordInput>`: `Input` + botón ojo (mostrar/ocultar, `aria-label`) y, con `showRules`, la lista de requisitos con ícono `CircleCheck` (`text-success`) / `Circle` (`text-muted-foreground`), como en la imagen.
- `prepareAvatar(file: File): Promise<Blob>` en `src/lib/image.ts`: lanza `Error` con «Solo se permiten imágenes PNG o JPG.» o «La imagen supera 1 MB.»; recorta al centro y reduce a 256×256, fondo blanco, `toBlob('image/jpeg', 0.85)`.
- `api.upload<T>(path: string, form: FormData)` en `src/lib/api.ts`: POST sin `Content-Type` (lo pone el navegador), mismo manejo de errores.

- [x] **Step 1:** Implementar; `bun run lint && bun run build` → OK.

### Task 6: Frontend — módulo Usuarios (tabla)

**Files:**
- Create: `src/features/users/api.ts`, `src/features/users/UsersPage.tsx`
- Modify: `src/App.tsx` (rutas reales en lugar de `moduleRoute('/users')`)

**Interfaces:**
- `useUsers({filters, sort, page, perPage})`, `useUser(id)`, `useCreateUser()`, `useUpdateUser(id)`, `useDeactivateUser()`, `useUploadUserPhoto(id)`, `useDeleteUserPhoto(id)`; `UserInput = {nombre, email, rol, activo?, password?}`. Invalidan `['users']`; si el usuario editado es el de la sesión → `updateUser`.
- `USER_FILTERS = ['search', 'rol', 'activo'] as const`.
- Columnas: Usuario (avatar + nombre, ordenable `nombre`), Correo (ordenable `email`), Rol (badge, ordenable `rol`), Estado (Activo/Inactivo, badge), Creado (`dd/MM/yyyy`, ordenable `created_at`, oculta por defecto), Opciones: Editar (`/users/:id/edit`), Desactivar (`ConfirmDialog`: «¿Desactivar a {nombre}? No podrá iniciar sesión.») o Reactivar; sin Desactivar en la fila propia. Filtros: Rol y Estado (selects). Búsqueda: «Buscar por nombre o correo…». Botón «Nuevo usuario». `mobileRow` como en Pacientes.

- [x] **Step 1:** Implementar; lint + build OK.

### Task 7: Frontend — alta y edición de usuario

**Files:**
- Create: `src/features/users/UserForm.tsx`, `src/features/users/UserFormPages.tsx`, `src/features/users/PhotoField.tsx`

**Interfaces:**
- `/users/new`: nombre, correo, rol (Administrador/Médico/Secretaria), contraseña (`PasswordInput showRules`) y confirmación, activo (switch, por defecto sí). Foto opcional: se sube después de crear (`POST /users/{id}/photo`).
- `/users/:id/edit`: mismos campos; contraseña opcional («Déjela vacía para no cambiarla»); sin rol ni activo si es el propio admin; guardar pide confirmación (`ConfirmDialog`) y al cancelar conserva lo escrito. `PhotoField` arriba: avatar grande, «Cambiar foto» (input file `accept="image/png,image/jpeg"`), «Quitar foto»; se guarda al elegir (toast).
- Volver a la lista con el estado `from` como en Pacientes.

- [x] **Step 1:** Implementar; lint + build OK.

### Task 8: Frontend — Mi perfil

**Files:**
- Create: `src/features/profile/ProfilePage.tsx`, `src/features/profile/api.ts` (`useChangePassword()` → `PUT /me/password`)
- Modify: `src/App.tsx` (`/profile` para todos los roles), `src/layouts/AppLayout.tsx` (título «Mi perfil» con ícono `UserRoundIcon` para `/profile`)

**Interfaces:**
- Tarjeta «Datos»: `PhotoField` del usuario de la sesión, nombre, correo y rol (solo lectura).
- Tarjeta «Cambiar contraseña»: contraseña actual, nueva (`showRules`), confirmar. Éxito → toast «Contraseña actualizada.» y formulario limpio; 422 bajo cada campo.

- [x] **Step 1:** Implementar; lint + build OK.

### Task 9: Verificación y coordinación

- [x] Backend corriendo (`php artisan migrate` en `tesis`, `php artisan serve`) y `bun run dev`; en el navegador (admin): crear un médico con foto, editarlo, desactivar/reactivar, filtros y orden; el admin en su propia fila. Secretaria: «Mi perfil», cambiar foto y contraseña (actual errónea → error). Revisar 375 px y modo oscuro.
- [x] `PASSWORD_STRICT=true` + `VITE_PASSWORD_STRICT=true`: la lista muestra 5 requisitos y el backend rechaza `secreta123`.
- [x] Registrar en `.claude/docs/cambios-para-backend.md` (cambios hechos en el backend desde esta sesión) y en `../backend/.claude/docs/cambios-para-frontend.md` si corresponde.
- [x] Revisión independiente (`requesting-code-review`) y aviso por Telegram con capturas.
