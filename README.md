<div align="center">

# Consultorio Dr. Freddy Pin P. — Frontend

**Aplicación web (SPA) para la gestión administrativa y clínica del consultorio.**

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Bun](https://img.shields.io/badge/Bun-000000?logo=bun&logoColor=white)

</div>

---

## Descripción

Interfaz web del sistema de tesis para el consultorio gineco-obstétrico del **Dr. Freddy Pin P.** (ULEAM). Es una SPA en React y TypeScript que consume la API REST del backend en Laravel (`../backend`) y adapta la navegación, las acciones y los reportes según el rol del usuario autenticado.

La interfaz está en español, es responsiva (escritorio y móvil) y oculta los módulos y acciones que el backend no permite; la autorización efectiva siempre la valida el backend.

## Módulos

- **Inicio / tablero:** vista diferenciada para admin, médico y secretaria.
- **Pacientes:** listado con búsqueda, ficha, alta, edición y eliminación lógica.
- **Historia clínica:** antecedentes, consultas médicas y detalle de atención.
- **Embarazos:** seguimiento, controles prenatales, cierre de embarazo y gráfica de presión arterial.
- **Citas y agenda:** agenda diaria, listado, creación, reprogramación y cambios de estado.
- **Horarios y bloqueos:** turnos de atención y días no laborables con citas afectadas.
- **Pagos y caja:** registro de pagos, recibos, confirmación/anulación y cierre de caja.
- **Reportes:** ingresos, pacientes, citas y disponibilidad por período, con exportación a PDF.
- **Administración:** usuarios, tipos de consulta y bitácora de auditoría.
- **Otros:** notificaciones internas, perfil y cambio de contraseña, página de estado.

## Stack tecnológico

| Área | Tecnología |
|---|---|
| Librería UI | React 19 |
| Lenguaje | TypeScript |
| Bundler | Vite 8 |
| Enrutamiento | React Router 8 |
| Datos y caché | TanStack Query 5 |
| Tablas | TanStack Table 9 |
| Formularios y validación | React Hook Form 7 + Zod 4 |
| Estilos | Tailwind CSS 4, Radix UI / shadcn |
| Calendario | FullCalendar 7 |
| Gráficas | Recharts 3 |
| Notificaciones | Sonner |
| Iconos | Lucide React |
| Pruebas E2E | Playwright (`playwright-core`) |
| Gestor de paquetes | Bun (recomendado; alternativa con npm) |

## Requisitos previos

- **Bun** (recomendado) o una versión LTS de **Node.js** compatible con Vite 8, con npm.
- **Backend** en ejecución (por defecto en `http://localhost:8000/api`). Ver [`../backend/README.md`](../backend/README.md).

## Instalación y configuración

```powershell
# 1. Ingresar al proyecto
cd frontend

# 2. Instalar dependencias (Bun recomendado)
bun install
# Alternativa con npm:
# npm install

# 3. Configurar variables de entorno
Copy-Item .env.example .env

# 4. Iniciar el servidor de desarrollo
bun run dev
# Alternativa:
# npm run dev
```

La aplicación queda disponible en `http://localhost:5173`.

### Variables de entorno

| Variable | Descripción | Ejemplo |
|---|---|---|
| `VITE_API_URL` | URL base de la API del backend | `http://localhost:8000/api` |
| `VITE_PASSWORD_STRICT` | Muestra y exige las reglas estrictas de contraseña (mayúscula, minúscula, número y símbolo). Mantener igual que `PASSWORD_STRICT` del backend | `true` |

## Scripts disponibles

| Comando | Descripción |
|---|---|
| `bun run dev` | Servidor de desarrollo con HMR |
| `bun run build` | Verificación de tipos y build de producción en `dist/` |
| `bun run preview` | Sirve el build de producción localmente |
| `bun run lint` | Ejecuta ESLint |
| `bun test` / `bun run test` | Ejecuta las pruebas unitarias |
| `bun run e2e` | Ejecuta las pruebas end-to-end |

Con npm, los comandos equivalentes son `npm run dev`, `npm run build`, `npm run lint`, `npm test` y `npm run e2e`.

> Si se cambia `VITE_PASSWORD_STRICT` o `VITE_API_URL`, reiniciar el servidor de desarrollo o reconstruir la aplicación, ya que Vite incrusta las variables `VITE_*` en tiempo de compilación.

## Estructura del proyecto

```text
frontend/
├── e2e/                      # Pruebas end-to-end y su documentación
├── public/                   # Recursos públicos
├── src/
│   ├── auth/                 # Autenticación, sesión y permisos (permissions.ts)
│   ├── components/           # Componentes compartidos (UI, tablas, layout)
│   ├── features/             # Módulos por dominio:
│   │   ├── appointments/     # Agenda, citas y estados
│   │   ├── audit/            # Bitácora de auditoría
│   │   ├── consultation-types/ # Tipos de consulta
│   │   ├── consultations/    # Consultas médicas
│   │   ├── home/             # Inicio por rol
│   │   ├── medical-history/  # Antecedentes clínicos
│   │   ├── notifications/    # Notificaciones internas
│   │   ├── patients/         # Pacientes
│   │   ├── payments/         # Pagos, recibos y cierre de caja
│   │   ├── pregnancies/      # Embarazos y controles prenatales
│   │   ├── profile/          # Perfil y contraseña
│   │   ├── reports/          # Reportes y exportación PDF
│   │   ├── schedule/         # Horarios y bloqueos
│   │   ├── status/           # Página de estado
│   │   └── users/            # Gestión de usuarios
│   ├── hooks/                # Hooks reutilizables
│   ├── layouts/              # Estructuras de página
│   ├── lib/                  # Cliente API, utilidades, validaciones de contraseña
│   ├── theme/                # Proveedor de tema
│   └── types/                # Tipos compartidos
├── App.tsx                   # Definición de rutas
├── .env.example              # Variables de entorno de ejemplo
└── package.json
```

## Roles y visibilidad en la interfaz

| Rol | Qué ve |
|---|---|
| **Admin** | Inicio con resumen y reportes con montos (resumen, ingresos y disponibilidad). En Pagos solo ve el cierre de caja con totales; no ve la lista de pagos ni los recibos (`/payments` redirige al cierre). Ve el reporte de ingresos, igual que el médico. |
| **Médico** | Reportes con montos (resumen e ingresos), sin pagos ni cierre de caja. |
| **Secretaria** | Pagos, recibos y cierre de caja completo. Reportes de pacientes y citas, sin montos (sin resumen ni ingresos). |

La interfaz oculta lo que el backend no permite (`src/auth/permissions.ts`); el backend es quien valida.

## Credenciales de desarrollo

Las cuentas de prueba las crea el backend con `php artisan migrate:fresh --seed` (solo en entorno local/testing):

| Rol | Correo | Contraseña |
|---|---|---|
| Admin | `admin@consultorio.com` | `$admin-193` |
| Médico | `medico@consultorio.com` | `$medico-193` |
| Secretaria | `secretaria@consultorio.com` | `$secretaria-193` |

> Con `VITE_PASSWORD_STRICT=true` / `PASSWORD_STRICT=true`, al **crear o cambiar** una contraseña se exige mínimo 8 caracteres con mayúscula, minúscula, número y símbolo. Las contraseñas del seed se asignan directamente en el backend y sirven para iniciar sesión.

## Pruebas

```powershell
# Pruebas unitarias (Bun)
bun test

# Lint y build
bun run lint
bun run build
```

### Pruebas end-to-end

Los recorridos E2E usan Chromium mediante Playwright y simulan la API con `page.route` (no requieren backend ni base de datos):

```powershell
# Terminal 1: construir y servir el frontend en el puerto 4173
bun run build
node node_modules/vite/bin/vite.js preview --port 4173 --strictPort

# Terminal 2: ejecutar los recorridos
bun run e2e
```

Variables opcionales: `E2E_BASE` (por defecto `http://localhost:4173`) y `E2E_CHROMIUM` (ruta a un navegador basado en Chromium; si no se indica, se usa Microsoft Edge instalado). Más detalle en [`e2e/README.md`](e2e/README.md).

## Documentación relacionada

- **Backend y contrato de API:** [`../backend/README.md`](../backend/README.md) y [`../backend/.claude/docs/API.md`](../backend/.claude/docs/API.md)
- **Colección Bruno de la API:** `../backend/bruno/`
- **Pruebas E2E:** [`e2e/README.md`](e2e/README.md)
- **Diagramas y documentación de tesis:** `../backend/docs/tesis/`
- **Guía de instalación del entorno:** `C:\Users\HP\Documents\Guia-Setup-Tesis-Laravel-Frontend-Windows.md`
