import { describe, expect, test } from 'bun:test'
import { formatMoney, parseMoney, toMoneyInput } from './money'

describe('formatMoney', () => {
  test('usa el formato de Ecuador', () => {
    expect(formatMoney(1250.5)).toBe('$1.250,50')
    expect(formatMoney(40)).toBe('$40,00')
  })

  test('sin valor muestra una raya', () => {
    expect(formatMoney(null)).toBe('—')
  })
})

describe('parseMoney', () => {
  test('acepta coma o punto decimal y separador de miles con coma', () => {
    expect(parseMoney('40')).toBe(40)
    expect(parseMoney('35,5')).toBe(35.5)
    expect(parseMoney('35.50')).toBe(35.5)
    expect(parseMoney('1.250,50')).toBe(1250.5)
    expect(parseMoney(' $ 80 ')).toBe(80)
  })

  test('rechaza texto, más de dos decimales o vacío', () => {
    expect(parseMoney('abc')).toBeNull()
    expect(parseMoney('10,555')).toBeNull()
    expect(parseMoney('')).toBeNull()
    expect(parseMoney('-5')).toBeNull()
  })
})

test('toMoneyInput deja dos decimales con coma', () => {
  expect(toMoneyInput(40)).toBe('40,00')
  expect(toMoneyInput(35.5)).toBe('35,50')
})
