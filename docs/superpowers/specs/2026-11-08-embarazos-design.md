# Embarazos y controles prenatales — diseño

Fecha: 2026-11-08 · Rama: `feature/embarazos` (frontend y backend) · Rol: solo médico.

## Intención

El médico (gineco-obstetra) sigue a sus pacientes embarazadas. En cada visita llena una **consulta normal y además el control
prenatal** (decisión del usuario). Quiere ver de un vistazo en qué semana va la paciente, la FPP, el riesgo y la evolución
de los controles, sin hacer cuentas. El backend ya tiene el módulo (`d9963ca`); falta la interfaz.

## Objetivos

1. Pestaña **Embarazos** en la ficha de la paciente (`/patients/:id?tab=embarazos`): registrar, corregir y finalizar el
   embarazo; ver la tabla cronológica de controles; ver embarazos anteriores.
2. En **Nueva consulta**, si la paciente tiene un embarazo en curso, una sección **Control prenatal** que se guarda junto
   con la consulta en un solo paso: se guardan las dos cosas o ninguna.
3. Corregir un control ya guardado desde la pestaña Embarazos (`PUT`).
4. Mostrar el embarazo en curso en el panel «Contexto clínico» del formulario de consulta.

## No objetivos

- Borrar embarazos o controles (el backend no tiene `DELETE`; las correcciones quedan en la auditoría).
- Gráficas de evolución (peso, AU): se pueden agregar después; la tabla basta para la tesis.
- Registrar un control suelto sin consulta desde la interfaz (la API lo permite, pero el flujo del médico es consulta + control).
- Acceso de secretaria o admin (403 en el backend; no se muestran).

## Anti-objetivos

- Que una consulta quede guardada sin su control (o al revés) por un error a medias.
- Calcular semanas o FPP en el front como dato oficial: las calcula el servidor. El front solo puede estimarlas para
  mostrarlas en el formulario antes de guardar.
- Colores directos: todo con tokens de `src/index.css`.

## Enfoques considerados

- **A (elegido por el usuario): control dentro del formulario de consulta, guardado atómico.** `POST /consultations` acepta un
  objeto `control_prenatal` y crea ambos en la misma transacción. Un solo formulario y un solo «Guardar»; los 422 del control
  salen bajo su campo. Costo: cambio pequeño en el backend con sus tests.
- B: mismo formulario, dos `POST` seguidos desde el front. Sin backend, pero si el control falla la consulta queda sin control.
- C: dos pantallas (consulta y luego «Registrar control»). Sin backend, pero el médico puede saltarse la segunda.

## Cambios en el backend (autorizados por el usuario)

- `StoreConsultationRequest`: nuevo campo opcional `control_prenatal` (objeto). Reglas: las de
  `StorePrenatalControlRequest::measurementRules()` con prefijo `control_prenatal.`. Validaciones extra:
  - la paciente debe tener un embarazo `en_curso` → si no, 422 en `control_prenatal`;
  - la fecha de la consulta (la de la cita, la enviada o hoy) dentro del embarazo → 422 en `control_prenatal`
    (reutilizar `validateDateWithinPregnancy`, mapeando el error);
  - presión diastólica < sistólica → 422 en `control_prenatal.presion_diastolica` (reutilizar `validatePressure`).
- `ConsultationController@store`: dentro de la misma transacción, si viene `control_prenatal`, crear el control en el
  embarazo en curso con `consultation_id` y la fecha de la consulta.
- `ConsultationResource`: nuevo campo `control_prenatal` (`PrenatalControl` o `null`) en `show` y `store`; en el listado
  basta `null` o no cargarlo (decisión del builder, documentarla).
- Tests: crea ambos; 422 sin embarazo en curso; 422 por presión; 422 por fecha fuera del embarazo y que **no** se crea la
  consulta (atomicidad); sin `control_prenatal` todo sigue igual. Actualizar `API.md`, Bruno y `cambios-para-frontend.md`.

## Interfaz

### Pestaña Embarazos (ficha de la paciente)

- Cuarta pestaña tras «Consultas», visible solo con `can.viewClinical`. Paciente eliminada: solo lectura.
- **Embarazo en curso** (si existe): tarjeta de resumen arriba con las **semanas actuales** como dato principal, FPP, FUM,
  riesgo (badge; «Alto» con un token de advertencia) y observaciones. Acciones: «Corregir» (FUM, riesgo, observaciones) y
  «Finalizar embarazo» (ConfirmDialog que nombra a la paciente y la FPP).
- **Controles** del embarazo en curso: tabla cronológica (fecha, semanas, peso, PA, AU, FCF, movimientos, edema) con
  «Opciones»: «Ver consulta» (si está vinculado) y «Corregir control». En móvil, tarjetas.
- **Sin embarazo en curso**: estado vacío con «Registrar embarazo» (FUM, riesgo, observaciones). El mismo formulario permite
  registrar un embarazo anterior como `finalizado`.
- **Embarazos anteriores**: lista compacta (FUM, FPP, estado, n.º de controles); al desplegar uno se piden sus controles.
- La API del listado es paginada (`GET /pregnancies?patient_id=`); con `per_page` alto (p. ej. 50) basta para una paciente.

### Sección Control prenatal (Nueva consulta)

- Aparece solo si la paciente tiene un embarazo `en_curso`. Muestra «Semana N (estimada a la fecha de la consulta) · FPP».
- Interruptor «Registrar control prenatal», activado por defecto. Desactivado → no se envía `control_prenatal`.
- Campos: peso (kg), PA sistólica/diastólica, AU (cm), FCF (lpm), movimientos fetales y edema (Sí/No/sin dato),
  observaciones. Validación en zod con los mismos rangos que el backend; los 422 del backend con
  `applyApiErrors` (claves `control_prenatal.*`) y el error general en la sección.
- Con el interruptor activado y ninguna medida llena, se pide al menos una o desactivar el control.
- **Corregir consulta** no toca el control: se corrige desde la pestaña Embarazos.
- **Detalle de consulta** muestra el control vinculado, si lo hay, con enlace a la pestaña Embarazos. Si no lo hay y la
  paciente tiene un embarazo en curso, ofrece «Registrar control prenatal» (mismo formulario de medidas) con
  `POST /pregnancies/{id}/controls` y `consultation_id`: cubre el olvido o el embarazo registrado después de la consulta.
- Un embarazo `en_curso` con más de 42 semanas muestra en la pestaña un aviso para finalizarlo (el backend rechaza
  controles después de la semana 45).

### Contexto clínico

- El panel de la consulta agrega «Embarazo en curso: semana N · FPP dd/MM/yyyy · riesgo».

## Decisiones del usuario

- Consulta + control en la misma visita (no solo control).
- Enfoque A, con cambio en el backend.

## Decisiones mías (revisables)

- Sin control suelto desde la interfaz, sin gráficas y sin badge de embarazo en el encabezado de la ficha (alcance mínimo).
- La tabla de controles usa `components/ui/table` y no `DataTable`: `GET /pregnancies/{id}/controls` no está paginado y
  `DataTable` exige `meta` de paginación. Son pocos controles por embarazo (unos 10–15).
- Un embarazo finalizado se reabre cambiando su estado en «Corregir» (el backend valida que no haya otro en curso).
- «Registrar control prenatal» en el detalle de la consulta para los controles olvidados (usa la API ya existente).
- Interruptor activado por defecto: lo normal es registrar el control en cada consulta de una embarazada.
- Si hace falta `switch` o `checkbox` de shadcn, se agregan con `bunx --bun shadcn@latest add` (no es una dependencia nueva
  fuera de `radix-ui`; se confirma al implementar).

## Lo que queda al builder

- Nombres de componentes y archivos dentro de `src/features/pregnancies/`.
- Tipos en `src/types/clinical.ts` o un archivo propio.
- Claves de TanStack Query e invalidaciones (crear consulta con control → invalidar embarazos y controles de la paciente).
- Detalles visuales finos, revisados con la skill impeccable.
