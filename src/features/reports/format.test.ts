import { describe, expect, test } from 'bun:test'
import { formatRate, plural, shareOf } from './format'

describe('formatRate', () => {
  test('usa coma decimal y el signo de porcentaje', () => {
    expect(formatRate(25)).toBe('25,0 %')
    expect(formatRate(33.3)).toBe('33,3 %')
  })

  test('sin citas resueltas muestra una raya', () => {
    expect(formatRate(null)).toBe('—')
    expect(formatRate(undefined)).toBe('—')
  })

  test('el cero es una tasa válida, no una raya', () => {
    expect(formatRate(0)).toBe('0,0 %')
  })
})

describe('shareOf', () => {
  test('calcula la parte sobre el total', () => {
    expect(shareOf(1, 4)).toBe(25)
    expect(shareOf(3, 3)).toBe(100)
  })

  test('sin total no divide por cero', () => {
    expect(shareOf(0, 0)).toBe(0)
  })
})

describe('plural', () => {
  test('elige singular o plural', () => {
    expect(plural(1, 'paciente', 'pacientes')).toBe('1 paciente')
    expect(plural(0, 'paciente', 'pacientes')).toBe('0 pacientes')
    expect(plural(5, 'cita', 'citas')).toBe('5 citas')
  })
})
