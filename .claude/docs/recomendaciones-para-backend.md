# Recomendaciones para el backend

Problemas, sugerencias y decisiones pendientes detectados desde el frontend.
Formato y estados: ver "Coordinación con el backend" en `CLAUDE.md`.

## 2026-11-02 - Cédula ocupada por pacientes eliminados (soft delete)
**Estado:** Aplicado (2026-11-03, commit backend `b3056b8`)
**Detectado en:** módulo Pacientes del frontend (alta y eliminación de pacientes)

### Problema
- `DELETE /patients/{id}` hace soft delete (`deleted_at`), pero la cédula sigue ocupada.
- `StorePatientRequest` usa `Rule::unique('patients')`, que también cuenta los pacientes eliminados.
- Además, la migración de `patients` define `cedula` con índice `unique()` en la base de datos.
- Resultado: si la secretaria elimina un paciente y luego quiere registrarlo de nuevo, recibe 422
  "Ya existe un paciente registrado con esta cédula.", aunque el paciente no aparezca en ningún
  listado ni búsqueda. No hay forma de recuperarlo desde la API.
- Lo mismo aplica a `numero_historia`, que también es único.

### Opciones
1. **Restaurar al paciente eliminado (recomendada).**
   - Ventajas: una persona = una cédula = una historia clínica; se conserva el historial
     (LOPDP; los registros clínicos no se borran).
   - Cómo: al crear con una cédula que pertenece a un paciente eliminado, responder 422 con un
     mensaje claro (p. ej. "Esta cédula pertenece a un paciente eliminado.") y exponer
     `POST /patients/{id}/restore` (solo secretaria) para reactivarlo.
   - Alternativa dentro de esta opción: que `GET /patients?search=` permita `?trashed=only`
     para encontrar al paciente eliminado.
   - Desventaja: requiere un endpoint nuevo y su botón en el frontend.
2. **Permitir un registro nuevo con la misma cédula.**
   - Cómo: cambiar la regla a `Rule::unique('patients')->withoutTrashed()` **y** reemplazar el
     índice único por uno parcial en PostgreSQL: `UNIQUE (cedula) WHERE deleted_at IS NULL`.
     Si solo se cambia la regla, el índice provoca un error 500.
   - Ventaja: no requiere endpoint nuevo.
   - Desventaja: la misma persona quedaría con dos historias clínicas separadas.

Se recomienda la opción 1 porque mantiene una sola historia clínica por persona.

### Al implementarlo
- Tests: eliminar → volver a registrar (o restaurar) → listar.
- Actualizar `API.md` (nuevo endpoint o cambio de regla) para que el frontend agregue el botón.

## 2026-11-03 - Listado de citas: orden y búsqueda de paciente por texto
**Estado:** Aplicado (2026-11-03, commit backend `bd70815`)
**Detectado en:** Agenda del frontend, listado de citas (RF17, `/appointments/list`)

### Problema
- `GET /appointments` siempre ordena por `fecha` y `hora` de forma ascendente y no acepta `sort`.
  Sin filtros, la primera página muestra las citas más antiguas; para ver las próximas o las más
  recientes hay que filtrar por fecha o ir a la última página. Las columnas del DataTable quedan
  sin orden, porque el frontend no lo simula.
- El filtro por paciente solo existe como `patient_id`. El frontend busca primero al paciente
  (`GET /patients?search=`) y luego filtra. Funciona, pero no se puede escribir directamente
  el nombre o la cédula en el listado.

### Opciones
1. **Agregar `sort` (recomendada) y, opcionalmente, `search`.**
   - `sort` con lista blanca, igual que en pacientes: `fecha` (con `hora` como desempate), `-fecha`, `estado`.
   - `search`: buscar por palabra en nombres, apellidos y cédula del paciente (misma lógica que `GET /patients`).
   - Ventajas: el listado puede mostrar primero las citas recientes y ordenar por columna; búsqueda en un paso.
   - Desventajas: más parámetros que validar y probar.
2. **Dejarlo como está.**
   - Ventaja: no hay cambios. El listado ya cumple el RF17 (filtrar por fecha, paciente y estado).
   - Desventaja: el orden fijo es poco práctico cuando hay muchas citas.

Se recomienda la opción 1 solo con `sort`. `search` es opcional porque el selector de paciente ya cubre el caso.

### Al implementarlo
- `IndexAppointmentRequest`: validar `sort` (y `search` si se agrega).
- Tests: orden ascendente y descendente, valor de `sort` no permitido (422).
- Actualizar `API.md`. El frontend activará `enableSorting` en las columnas admitidas.

## 2026-11-03 - Fechas en formato `yyyy-MM-dd` dentro de mensajes de error
**Estado:** Aplicado (2026-11-03, commit backend `57725f7`)
**Detectado en:** Agenda del frontend (mover una cita a un horario ocupado)

### Problema
- Al reprogramar a un horario ocupado, la API responde 422 con el mensaje
  "Ya existe una cita el 2026-11-05 a las 10:00.". El frontend lo muestra tal cual en un toast.
- En la interfaz las fechas se muestran como `dd/MM/yyyy`. Es posible que otros mensajes de
  `AgendaService` (bloqueos, días sin atención) también usen `yyyy-MM-dd`.

### Opciones
1. **Formatear las fechas de los mensajes como `dd/MM/yyyy` (recomendada).**
   - Ventaja: mensajes coherentes con el resto de la interfaz, sin lógica extra en el frontend.
   - Desventaja: hay que revisar y ajustar los tests que comparan el texto de los mensajes.
2. **Que el frontend reescriba las fechas dentro de los mensajes.**
   - Desventaja: frágil, porque depende del texto exacto de cada mensaje.

### Al implementarlo
- Revisar los mensajes de `AgendaService` y de los FormRequests de citas y bloqueos.
- Actualizar los tests que comparan mensajes.
