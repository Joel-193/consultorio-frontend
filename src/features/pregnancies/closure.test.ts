import { describe, expect, test } from 'bun:test'
import { closeSchema, emptyClosureValues, fechaSugerida, puedeReabrir, terminaGestacion, toClosureInput, toOptionalClosure, validateClosure } from './closure'

const ctx = { fum: '2026-01-01', hoy: '2026-11-09', requerido: true }

describe('validateClosure', () => {
  test('al cerrar exige motivo y fecha', () => {
    const errors = validateClosure(emptyClosureValues, ctx)
    expect(errors.motivo_cierre).toBe('Seleccione el motivo de cierre.')
    expect(errors.fecha_cierre).toContain('Indique la fecha de cierre')
  })

  test('en un antecedente motivo y fecha son opcionales', () => {
    expect(validateClosure(emptyClosureValues, { ...ctx, requerido: false })).toEqual({})
  })

  test('«otro» obliga a describir el motivo', () => {
    const errors = validateClosure({ motivo_cierre: 'otro', fecha_cierre: '2026-05-01', observaciones_cierre: '  ' }, ctx)
    expect(errors.observaciones_cierre).toBe('Describa el motivo de cierre.')
    expect(validateClosure({ motivo_cierre: 'otro', fecha_cierre: '2026-05-01', observaciones_cierre: 'Mudanza' }, ctx)).toEqual({})
  })

  test('la fecha no puede ser futura ni anterior a la FUM', () => {
    const v = { motivo_cierre: 'parto' as const, observaciones_cierre: '' }
    expect(validateClosure({ ...v, fecha_cierre: '2026-11-10' }, ctx).fecha_cierre).toBe('La fecha de cierre no puede ser futura.')
    expect(validateClosure({ ...v, fecha_cierre: '2025-12-31' }, ctx).fecha_cierre).toBe(
      'La fecha de cierre no puede ser anterior a la FUM (01/01/2026).',
    )
  })

  test('parto o pérdida no pasan de la semana 45; abandono sí', () => {
    const viejo = { fum: '2025-01-01', hoy: '2026-11-09', requerido: true }
    // FUM + 46 semanas = 2025-11-19
    expect(validateClosure({ motivo_cierre: 'parto', fecha_cierre: '2025-11-19', observaciones_cierre: '' }, viejo)).toEqual({})
    expect(
      validateClosure({ motivo_cierre: 'aborto_espontaneo', fecha_cierre: '2025-11-20', observaciones_cierre: '' }, viejo).fecha_cierre,
    ).toBe('En esa fecha el embarazo tendría más de 45 semanas.')
    expect(validateClosure({ motivo_cierre: 'abandono', fecha_cierre: '2026-06-01', observaciones_cierre: '' }, viejo)).toEqual({})
  })

  test('no antes del último control', () => {
    const errors = validateClosure(
      { motivo_cierre: 'traslado', fecha_cierre: '2026-05-01', observaciones_cierre: '' },
      { ...ctx, ultimoControl: '2026-06-15' },
    )
    expect(errors.fecha_cierre).toBe('Hay controles prenatales posteriores a esa fecha (el último, el 15/06/2026).')
  })
})

describe('fechaSugerida', () => {
  test('abandono o traslado → último control; si no hay, hoy', () => {
    expect(fechaSugerida('abandono', '2026-06-15', '2026-11-09')).toBe('2026-06-15')
    expect(fechaSugerida('traslado', null, '2026-11-09')).toBe('2026-11-09')
  })

  test('parto, pérdidas y otro → hoy', () => {
    expect(fechaSugerida('parto', '2026-06-15', '2026-11-09')).toBe('2026-11-09')
    expect(fechaSugerida('otro', '2026-06-15', '2026-11-09')).toBe('2026-11-09')
  })
})

test('terminaGestacion sigue a PregnancyClosureReason::endsGestation', () => {
  expect(['parto', 'cesarea', 'aborto_espontaneo', 'aborto_inducido', 'ectopico', 'mola'].every((m) => terminaGestacion(m as never))).toBe(true)
  expect(['abandono', 'traslado', 'otro', ''].some((m) => terminaGestacion(m as never))).toBe(false)
})

test('toClosureInput y toOptionalClosure envían null en lo vacío', () => {
  expect(toClosureInput({ motivo_cierre: 'cesarea', fecha_cierre: '2026-10-01', observaciones_cierre: '  ' })).toEqual({
    motivo_cierre: 'cesarea',
    fecha_cierre: '2026-10-01',
    observaciones_cierre: null,
  })
  expect(toOptionalClosure(emptyClosureValues)).toEqual({ motivo_cierre: null, fecha_cierre: null, observaciones_cierre: null })
})

test('closeSchema pone cada error en su campo', () => {
  const r = closeSchema({ fum: '2026-01-01', ultimoControl: null }, '2026-11-09').safeParse({
    motivo_cierre: 'otro',
    fecha_cierre: '',
    observaciones_cierre: '',
  })
  expect(r.success).toBe(false)
  const paths = r.error?.issues.map((i) => i.path.join('.')).sort()
  expect(paths).toEqual(['fecha_cierre', 'observaciones_cierre'])
})

test('puedeReabrir: no si en curso tendría más de 45 semanas', () => {
  // FUM + 46 semanas = 2026-11-19
  expect(puedeReabrir('2026-01-01', '2026-11-18')).toBe(true)
  expect(puedeReabrir('2026-01-01', '2026-11-19')).toBe(false)
})
