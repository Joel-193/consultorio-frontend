import { addWeeks, format, parseISO } from 'date-fns'
import { z } from 'zod'
import { formatDate } from '@/lib/dates'
import type { ClosureInput, MotivoCierre } from '@/types/pregnancy'

/** Mismo tope que el backend (`Pregnancy::MAX_SEMANAS_GESTACION`). */
export const MAX_SEMANAS = 45

/** Valores del formulario de cierre (`''` = sin elegir / vacío). */
export interface ClosureValues {
  motivo_cierre: MotivoCierre | ''
  fecha_cierre: string
  observaciones_cierre: string
}

export const emptyClosureValues: ClosureValues = { motivo_cierre: '', fecha_cierre: '', observaciones_cierre: '' }

export type ClosureField = keyof ClosureValues

/**
 * El motivo marca el fin real de la gestación (parto o pérdida). Abandono, traslado y otro usan
 * la última fecha con noticias y pueden pasar de la semana 45 (`PregnancyClosureReason::endsGestation`).
 */
export const terminaGestacion = (motivo: MotivoCierre | '') =>
  motivo !== '' && motivo !== 'abandono' && motivo !== 'traslado' && motivo !== 'otro'

/** Sin desenlace conocido: la fecha de cierre es la última con noticias (último control o cita). */
export const sinDesenlace = (motivo: MotivoCierre | '') => motivo === 'abandono' || motivo === 'traslado'

/**
 * Fecha sugerida al elegir el motivo: para abandono o traslado, la del último control (si hay);
 * para el resto, hoy (el desenlace suele registrarse el mismo día).
 */
export function fechaSugerida(motivo: MotivoCierre | '', ultimoControl: string | null | undefined, hoy: string): string {
  return sinDesenlace(motivo) && ultimoControl ? ultimoControl : hoy
}

export interface ClosureContext {
  /** FUM del embarazo (`yyyy-MM-dd`). */
  fum: string
  /** Fecha del último control registrado, si hay. */
  ultimoControl?: string | null
  /** Hoy (`yyyy-MM-dd`, zona del consultorio). */
  hoy: string
  /** true al cerrar un embarazo en curso: motivo y fecha obligatorios. En un antecedente son opcionales. */
  requerido: boolean
}

/**
 * Las mismas reglas que valida el backend (`StorePregnancyRequest::validateClosure` y `ClosePregnancyRequest`),
 * para avisar antes de enviar. Devuelve un mensaje por campo con error.
 */
export function validateClosure(v: ClosureValues, ctx: ClosureContext): Partial<Record<ClosureField, string>> {
  const errors: Partial<Record<ClosureField, string>> = {}
  if (ctx.requerido && !v.motivo_cierre) errors.motivo_cierre = 'Seleccione el motivo de cierre.'
  if (ctx.requerido && !v.fecha_cierre) {
    errors.fecha_cierre = 'Indique la fecha de cierre (para abandono o traslado, la del último control o cita).'
  }
  if (v.motivo_cierre === 'otro' && !v.observaciones_cierre.trim()) {
    errors.observaciones_cierre = 'Describa el motivo de cierre.'
  }
  if (v.observaciones_cierre.length > 5000) errors.observaciones_cierre = 'Máximo 5000 caracteres.'

  const fecha = v.fecha_cierre
  if (!fecha) return errors
  const limite = ctx.fum ? format(addWeeks(parseISO(ctx.fum), MAX_SEMANAS + 1), 'yyyy-MM-dd') : null
  if (fecha > ctx.hoy) errors.fecha_cierre = 'La fecha de cierre no puede ser futura.'
  else if (ctx.fum && fecha < ctx.fum) {
    errors.fecha_cierre = `La fecha de cierre no puede ser anterior a la FUM (${formatDate(ctx.fum)}).`
  } else if (limite && terminaGestacion(v.motivo_cierre) && fecha > limite) {
    errors.fecha_cierre = `En esa fecha el embarazo tendría más de ${MAX_SEMANAS} semanas.`
  } else if (ctx.ultimoControl && fecha < ctx.ultimoControl) {
    errors.fecha_cierre = `Hay controles prenatales posteriores a esa fecha (el último, el ${formatDate(ctx.ultimoControl)}).`
  }
  return errors
}

/** Campos de cierre como strings (`''` = vacío); las reglas van en `addClosureIssues`. */
export const closureShape = {
  motivo_cierre: z.custom<ClosureValues['motivo_cierre']>((v) => typeof v === 'string'),
  fecha_cierre: z.string(),
  observaciones_cierre: z.string(),
}

/** Pasa los errores de `validateClosure` a un `superRefine` de zod (cada uno en su campo). */
export function addClosureIssues(v: ClosureValues, ctx: ClosureContext, zctx: z.RefinementCtx) {
  for (const [campo, message] of Object.entries(validateClosure(v, ctx))) {
    zctx.addIssue({ code: 'custom', path: [campo], message })
  }
}

/** Esquema del panel «Cerrar embarazo» (FUM y último control vienen del embarazo). */
export const closeSchema = (ctx: Omit<ClosureContext, 'hoy' | 'requerido'>, hoy: string) =>
  z.object(closureShape).superRefine((v, zctx) => addClosureIssues(v, { ...ctx, hoy, requerido: true }, zctx))

/** Body de `POST /pregnancies/{id}/close` (los valores ya validados). */
export function toClosureInput(v: ClosureValues): ClosureInput {
  return {
    motivo_cierre: v.motivo_cierre as MotivoCierre,
    fecha_cierre: v.fecha_cierre,
    observaciones_cierre: v.observaciones_cierre.trim() || null,
  }
}

/** Datos de cierre opcionales para `POST|PUT /pregnancies` de un embarazo `finalizado` (vacío → `null`). */
export function toOptionalClosure(v: ClosureValues): Pick<ClosureInput, 'observaciones_cierre'> & {
  motivo_cierre: MotivoCierre | null
  fecha_cierre: string | null
} {
  return {
    motivo_cierre: v.motivo_cierre || null,
    fecha_cierre: v.fecha_cierre || null,
    observaciones_cierre: v.observaciones_cierre.trim() || null,
  }
}

/**
 * Reabrir lo dejaría en curso con más de 45 semanas: el backend lo rechaza (`StorePregnancyRequest::exceedsMaxWeeks`,
 * FUM + 46 semanas ≤ hoy), así que no se ofrece.
 */
export const puedeReabrir = (fum: string, hoy: string) => format(addWeeks(parseISO(fum), MAX_SEMANAS + 1), 'yyyy-MM-dd') > hoy
