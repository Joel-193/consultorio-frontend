# Embarazos y controles prenatales — plan de implementación

> **Estado (2026-11-12):** ejecutado e integrado en `main`; casillas marcadas al cerrar la sesión según el historial de commits y los archivos entregados (no se re-verificó paso a paso).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Pestaña Embarazos en la ficha de la paciente y control prenatal guardado junto con la consulta, en un solo paso.

**Architecture:** El backend extiende `POST /consultations` con un objeto opcional `control_prenatal` creado en la misma
transacción, y devuelve `control_prenatal` en la consulta. El frontend agrega `src/features/pregnancies/` (API, pestaña,
formularios) y una sección de control en `ConsultationForm`.

**Tech Stack:** Laravel 12 + Pest (backend `../backend`); React 19 + TS + TanStack Query + react-hook-form + zod + shadcn/ui.

**Spec:** `docs/superpowers/specs/2026-11-08-embarazos-design.md`

## Global Constraints

- Rama `feature/embarazos` en **ambos** proyectos (crear en el backend desde `main`).
- Texto en español (Ecuador); fechas `dd/MM/yyyy` en pantalla y `yyyy-MM-dd` a la API.
- Solo clases semánticas de color; tokens nuevos solo en `src/index.css` (claro y oscuro).
- Sin dependencias nuevas; componentes shadcn con `bunx --bun shadcn@latest add <nombre>`.
- Rangos (iguales en zod y backend): peso 20–300 kg, sistólica 50–250, diastólica 30–150 y menor que la sistólica (se envían
  juntas), AU 0–50 cm, FCF 60–220 lpm, observaciones ≤ 5000.
- Solo el médico (`can.viewClinical`); paciente eliminada → solo lectura.
- Backend: `php artisan test` y `vendor/bin/pint` en verde. Frontend: `bun run lint` y `bun run build` en verde.

## Review Focus

1. Consulta con `control_prenatal` cuya fecha cae fuera del embarazo → 422 y **no** se crea la consulta ni se marca la cita como atendida (test en Task 1).
2. Consulta desde una cita (fecha fija) con control → el control toma la fecha de la cita (test en Task 1).
3. Interruptor activado sin ninguna medida → error en la sección, no se envía (verificación en Task 4).
4. Paciente sin embarazo en curso → la sección no aparece y no se envía `control_prenatal` (verificación en Task 4).
5. Finalizar con «Registrar embarazo» abierto para otra paciente / reabrir con otro en curso → se muestra el 422 `errors.estado` en el campo (verificación en Task 3).

---

### Task 1: Backend — `control_prenatal` en `POST /consultations`

**Files:**
- Modify: `../backend/app/Http/Requests/StoreConsultationRequest.php`
- Modify: `../backend/app/Http/Controllers/ConsultationController.php` (`store`, `show`)
- Modify: `../backend/app/Http/Resources/ConsultationResource.php`
- Test: `../backend/tests/Feature/Http/Controllers/ConsultationControllerTest.php` (nuevo `describe('prenatal control')`)
- Docs: `../backend/.claude/docs/API.md`, Bruno `../backend/bruno/Consultations/`, `../backend/.claude/docs/cambios-para-frontend.md`

**Interfaces:**
- Produces: `POST /consultations` acepta `control_prenatal?: { peso, presion_sistolica, presion_diastolica, altura_uterina, fcf, movimientos_fetales, edema, observaciones }` (todos opcionales). Errores en `control_prenatal` (general) y `control_prenatal.<campo>`.
- Produces: `ConsultationResource.control_prenatal: PrenatalControl | null` cuando la relación `prenatalControl` está cargada (`store` y `show`); ausente en el listado.

- [x] **Step 1: Tests que fallan** (Pest, `travelTo('2026-11-08 10:00')`, embarazo `en_curso` con FUM `2026-05-01`):
  - `it('creates the consultation and its prenatal control together')`: POST con `control_prenatal: {peso: 68.5, presion_sistolica: 110, presion_diastolica: 70}` → 201, `data.control_prenatal.consultation_id` = id de la consulta, `semanas_gestacion` = 27, `PrenatalControl::count()` = 1.
  - `it('takes the appointment date for the control')`: con `appointment_id` de una cita de hoy → `data.control_prenatal.fecha` = `2026-11-08`.
  - `it('rejects a control when the patient has no ongoing pregnancy')`: embarazo `finalizado` → 422 en `control_prenatal`, `Consultation::count()` = 0.
  - `it('rejects a diastolic pressure not lower than the systolic')` → 422 en `control_prenatal.presion_diastolica`.
  - `it('rolls back everything when the date is outside the pregnancy')`: `fecha` `2026-04-01` → 422 en `control_prenatal`, ni consulta ni control, cita sigue `programada`.
  - `it('keeps working without control_prenatal')`: POST actual → 201 y `data.control_prenatal` = `null`.
  - `it('shows the linked control in the consultation detail')`: GET `/consultations/{id}` → `data.control_prenatal.id`.
- [x] **Step 2:** `php artisan test --filter=ConsultationControllerTest` → los nuevos FALLAN.
- [x] **Step 3: Implementar.** Reglas: `'control_prenatal' => ['nullable', 'array']` más `measurementRules()` con claves prefijadas `control_prenatal.`. En `after()`: si viene `control_prenatal` y no hay errores en `patient_id`/`appointment_id`/`fecha`, buscar el embarazo `en_curso` de la paciente (sin él → error `control_prenatal`: «La paciente no tiene un embarazo en curso.»); presión con `StorePrenatalControlRequest::validatePressure` (adaptar para recibir la clave de error o crear un `Validator` auxiliar; el error debe quedar en `control_prenatal.presion_diastolica`); fecha con `validateDateWithinPregnancy` y el error movido a `control_prenatal`. Exponer `ongoingPregnancy(): ?Pregnancy` en el request. En el controlador, dentro de la transacción, `$pregnancy->prenatalControls()->create([...$data['control_prenatal'], 'consultation_id' => $consultation->id, 'fecha' => $consultation->fecha])`; quitar `control_prenatal` de `Consultation::create`. `store` y `show` cargan `prenatalControl`; el resource usa `PrenatalControlResource` con `whenLoaded`.
- [x] **Step 4:** `php artisan test` → todo PASA; `vendor/bin/pint`.
- [x] **Step 5:** `API.md` (sección Consultas: campo `control_prenatal`, errores, `control_prenatal` en la respuesta), Bruno (ejemplo con control), entrada `Pendiente` en `cambios-para-frontend.md` con el commit.
- [x] **Step 6: Commit** (backend): `Guarda el control prenatal junto con la consulta`.

### Task 2: Frontend — tipos y API de embarazos

**Files:**
- Create: `src/types/pregnancy.ts`
- Create: `src/features/pregnancies/api.ts`
- Modify: `src/types/clinical.ts` (`Consultation.control_prenatal?: PrenatalControl | null`; `ConsultationInput.control_prenatal?: PrenatalControlInput`)

**Interfaces:**
- Produces (tipos): `PregnancyStatus = 'en_curso' | 'finalizado'`, `PregnancyRisk = 'bajo' | 'alto'`, `Pregnancy` y `PrenatalControl` con los campos de API.md, `PregnancyInput = { fum, estado?, riesgo?, observaciones }` (+ `patient_id` al crear), `PrenatalControlInput` (medidas, todas `number | boolean | string | null`, sin `fecha`), `ESTADO_EMBARAZO_LABELS`, `RIESGO_LABELS`.
- Produces (hooks): `pregnancyKeys` (`all = ['pregnancies']`, `byPatient(id)`, `detail(id)`, `controls(id)`), `usePatientPregnancies(patientId, enabled = true)` (`GET /pregnancies?patient_id=&per_page=50`), `useOngoingPregnancy(patientId, enabled)` (deriva el `en_curso` del anterior), `usePregnancyControls(id, enabled)`, `useCreatePregnancy()`, `useUpdatePregnancy(id)`, `useCreateControl(pregnancyId)` (con `consultation_id`), `useUpdateControl(pregnancyId, controlId)`. Toda mutación invalida `['pregnancies']`; `useCreateControl` además `consultationKeys.all`.
- Modify: `useCreateConsultation` invalida también `['pregnancies']`.

- [x] **Step 1:** Escribir tipos y hooks siguiendo `features/consultations/api.ts`.
- [x] **Step 2:** `bun run build` → PASA.
- [x] **Step 3: Commit**: `Agrega tipos y API de embarazos y controles`.

### Task 3: Pestaña «Embarazos» en la ficha

**Files:**
- Create: `src/features/pregnancies/PregnanciesTab.tsx` (tarjeta en curso, anteriores, estado vacío)
- Create: `src/features/pregnancies/PregnancyFormSheet.tsx` (registrar/corregir: FUM, estado, riesgo, observaciones; `Sheet`)
- Create: `src/features/pregnancies/ControlsTable.tsx` (tabla `ui/table` + tarjetas en móvil; acciones con `TableActionButton`)
- Create: `src/features/pregnancies/ControlFields.tsx` + `control-schema.ts` (campos y zod reutilizados en Tasks 4 y 5)
- Create: `src/features/pregnancies/ControlFormSheet.tsx` (corregir un control; también registrar uno con `consultation_id`)
- Modify: `src/features/patients/PatientDetailPage.tsx` (`TABS` + `'embarazos'`, trigger y contenido)
- Modify: `src/index.css` (token `--riesgo-alto` / `--riesgo-alto-foreground`, claro y oscuro, si `warning` no basta)

**Interfaces:**
- Consumes: hooks de Task 2; `ConfirmDialog`, `EmptyState`, `ErrorState`, `applyApiErrors`, `formatDate`.
- Produces: `controlSchema` (zod) y `ControlFields({ form, prefix })` donde `prefix` es `''` o `'control_prenatal.'`; `toControlInput(values): PrenatalControlInput` (strings vacíos → `null`, números parseados).
- Produces: `PregnanciesTab({ patientId, canEdit, list })`, igual firma que `ConsultationsTab`.

- [x] **Step 1:** Implementar la pestaña: resumen con semanas actuales como dato principal, FPP, FUM, riesgo, observaciones; «Corregir» y «Finalizar embarazo» (`ConfirmDialog`: «¿Finalizar el embarazo de {paciente} (FPP {dd/MM/yyyy})?»); aviso si `semanas_actuales > 42`; tabla de controles; «Embarazos anteriores» desplegables (piden controles al abrir); estado vacío con «Registrar embarazo». Guardar una corrección pide confirmación y conserva lo escrito si se cancela.
- [x] **Step 2:** `bun run lint && bun run build` → PASA.
- [x] **Step 3: Verificar en el navegador** (médico, backend con seed): registrar, corregir FUM (cambian FPP y semanas), finalizar, reabrir con otro en curso → 422 bajo «Estado»; paciente eliminada sin botones; 375 px sin scroll horizontal; tema oscuro.
- [x] **Step 4: Commit**: `Agrega la pestaña Embarazos con controles prenatales`.

### Task 4: Control prenatal en «Nueva consulta»

**Files:**
- Modify: `src/features/consultations/ConsultationForm.tsx` (prop `pregnancy?: Pregnancy`; sección con interruptor y `ControlFields prefix="control_prenatal."`)
- Modify: `src/features/consultations/ConsultationFormPages.tsx` (`ConsultationCreatePage` usa `useOngoingPregnancy` y envía `control_prenatal`)
- Add (si falta): `bunx --bun shadcn@latest add switch`

**Interfaces:**
- Consumes: `controlSchema`, `ControlFields`, `toControlInput` (Task 3); `useOngoingPregnancy` (Task 2).
- Produces: `ConsultationFormSubmit.control_prenatal?: PrenatalControlInput`.

- [x] **Step 1:** Implementar: sección visible solo en `mode="create"` con `pregnancy`; encabezado «Semana N · FPP dd/MM/yyyy» (N estimada con `differenceInDays(fecha, fum) / 7`, etiquetada «estimada»); interruptor «Registrar control prenatal» activado; con interruptor activado y sin medidas → error «Ingrese al menos una medida o desactive el control.»; el error general `control_prenatal` del 422 se muestra en la sección. La confirmación de guardado menciona que se guarda también el control.
- [x] **Step 2:** `bun run lint && bun run build` → PASA.
- [x] **Step 3: Verificar en el navegador:** con control (aparece en la pestaña con semanas), presión inválida (error bajo el campo, nada guardado), desde una cita (fecha de la cita), paciente sin embarazo (sin sección), interruptor apagado (sin control).
- [x] **Step 4: Commit**: `Registra el control prenatal junto con la consulta`.

### Task 5: Detalle de consulta y contexto clínico

**Files:**
- Modify: `src/features/consultations/ConsultationDetailPage.tsx` (tarjeta «Control prenatal» o botón «Registrar control prenatal» que abre `ControlFormSheet` con `consultation_id`)
- Modify: `src/features/consultations/ClinicalContextPanel.tsx` («Embarazo en curso: semana N · FPP · riesgo»)

**Interfaces:**
- Consumes: `Consultation.control_prenatal` (Task 1/2), `useOngoingPregnancy`, `ControlFormSheet` (Task 3).

- [x] **Step 1:** Implementar. El botón aparece solo si no hay control, la paciente está activa y tiene embarazo en curso; los 422 de fecha se muestran en el sheet.
- [x] **Step 2:** `bun run lint && bun run build` → PASA; verificar ambos casos en el navegador.
- [x] **Step 3: Commit**: `Muestra el control prenatal en la consulta y el embarazo en el contexto clínico`.

### Task 6: Cierre

- [x] Revisión visual con la skill impeccable de la pestaña y la sección (jerarquía, móvil, tema oscuro); aplicar ajustes.
- [x] Marcar `Aplicado` en `../backend/.claude/docs/cambios-para-frontend.md`: «Embarazos y controles prenatales» y «404 en español» (con hashes), y la entrada nueva de Task 1.
- [x] Revisión final de la rama (`requesting-code-review`), `bun run lint`, `bun run build`, `php artisan test`.
- [x] Aviso por Telegram con resumen y commits.
