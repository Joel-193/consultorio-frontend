import { z } from 'zod'
import type { PrenatalControl, PrenatalControlInput } from '@/types/pregnancy'
import { ApiError } from '@/lib/api'

/** Sí / No / sin dato (los booleanos del control son opcionales). */
export type TriState = 'sin_dato' | 'si' | 'no'

/** Rangos del backend (`StorePrenatalControlRequest::measurementRules`). */
const RANGOS = {
  peso: { min: 20, max: 300, entero: false, label: 'El peso', unidad: 'kg' },
  presion_sistolica: { min: 50, max: 250, entero: true, label: 'La sistólica', unidad: 'mmHg' },
  presion_diastolica: { min: 30, max: 150, entero: true, label: 'La diastólica', unidad: 'mmHg' },
  altura_uterina: { min: 0, max: 50, entero: false, label: 'La altura uterina', unidad: 'cm' },
  fcf: { min: 60, max: 220, entero: true, label: 'La FCF', unidad: 'lpm' },
} as const

type Medida = keyof typeof RANGOS
const MEDIDAS = Object.keys(RANGOS) as Medida[]

const numero = (v: string) => Number(v.trim().replace(',', '.'))

export const controlSchema = z
  .object({
    peso: z.string(),
    presion_sistolica: z.string(),
    presion_diastolica: z.string(),
    altura_uterina: z.string(),
    fcf: z.string(),
    movimientos_fetales: z.enum(['sin_dato', 'si', 'no']),
    edema: z.enum(['sin_dato', 'si', 'no']),
    observaciones: z.string().trim().max(5000, 'Máximo 5000 caracteres.'),
  })
  .superRefine((v, ctx) => {
    for (const campo of MEDIDAS) {
      const texto = v[campo].trim()
      if (!texto) continue
      const n = numero(texto)
      const r = RANGOS[campo]
      if (!Number.isFinite(n) || (r.entero && !Number.isInteger(n))) {
        ctx.addIssue({ code: 'custom', path: [campo], message: r.entero ? 'Ingrese un número entero.' : 'Ingrese un número.' })
      } else if (n < r.min || n > r.max) {
        ctx.addIssue({ code: 'custom', path: [campo], message: `${r.label} debe estar entre ${r.min} y ${r.max} ${r.unidad}.` })
      }
    }
    const sis = v.presion_sistolica.trim()
    const dia = v.presion_diastolica.trim()
    if (sis && !dia) ctx.addIssue({ code: 'custom', path: ['presion_diastolica'], message: 'Ingrese también la diastólica.' })
    if (dia && !sis) ctx.addIssue({ code: 'custom', path: ['presion_sistolica'], message: 'Ingrese también la sistólica.' })
    if (sis && dia && numero(dia) >= numero(sis)) {
      ctx.addIssue({ code: 'custom', path: ['presion_diastolica'], message: 'La presión diastólica debe ser menor que la sistólica.' })
    }
  })

export type ControlValues = z.infer<typeof controlSchema>

export const emptyControlValues: ControlValues = {
  peso: '',
  presion_sistolica: '',
  presion_diastolica: '',
  altura_uterina: '',
  fcf: '',
  movimientos_fetales: 'sin_dato',
  edema: 'sin_dato',
  observaciones: '',
}

const toTri = (b: boolean | null): TriState => (b === null ? 'sin_dato' : b ? 'si' : 'no')
const fromTri = (t: TriState) => (t === 'sin_dato' ? null : t === 'si')
const str = (n: number | null) => (n === null ? '' : String(n))

export function controlToValues(c: PrenatalControl): ControlValues {
  return {
    peso: str(c.peso),
    presion_sistolica: str(c.presion_sistolica),
    presion_diastolica: str(c.presion_diastolica),
    altura_uterina: str(c.altura_uterina),
    fcf: str(c.fcf),
    movimientos_fetales: toTri(c.movimientos_fetales),
    edema: toTri(c.edema),
    observaciones: c.observaciones ?? '',
  }
}

/** Valores del formulario → body de la API (vacíos → `null`). Supone valores ya validados. */
export function toControlInput(v: ControlValues): PrenatalControlInput {
  const n = (s: string) => (s.trim() ? numero(s) : null)
  return {
    peso: n(v.peso),
    presion_sistolica: n(v.presion_sistolica),
    presion_diastolica: n(v.presion_diastolica),
    altura_uterina: n(v.altura_uterina),
    fcf: n(v.fcf),
    movimientos_fetales: fromTri(v.movimientos_fetales),
    edema: fromTri(v.edema),
    observaciones: v.observaciones.trim() || null,
  }
}

/**
 * Error 422 de `POST|PUT /pregnancies/{id}/controls` sin campo en el formulario: control vacío o embarazo cerrado
 * (`control`), fecha fuera del embarazo (`fecha`) o consulta ya vinculada (`consultation_id`). `null` si no hay.
 */
export function controlGeneralError(error: unknown): string | null {
  if (!(error instanceof ApiError) || !error.isValidation) return null
  return error.fieldError('control') ?? error.fieldError('fecha') ?? error.fieldError('consultation_id') ?? null
}

/** ¿Se llenó algún dato del control? */
export const hasControlData = (v: ControlValues) =>
  MEDIDAS.some((campo) => v[campo].trim() !== '') ||
  v.movimientos_fetales !== 'sin_dato' ||
  v.edema !== 'sin_dato' ||
  v.observaciones.trim() !== ''

/**
 * Valores que conviene mirar, para resaltarlos en la tabla. Solo umbrales usuales
 * (PA ≥ 140/90, FCF fuera de 110–160 lpm, edema); el criterio clínico es del médico.
 */
export function controlAlerts(c: PrenatalControl) {
  return {
    presion:
      (c.presion_sistolica !== null && c.presion_sistolica >= 140) ||
      (c.presion_diastolica !== null && c.presion_diastolica >= 90),
    fcf: c.fcf !== null && (c.fcf < 110 || c.fcf > 160),
    edema: c.edema === true,
  }
}
