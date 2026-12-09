import { describe, expect, test } from 'bun:test'
import { cedulaError } from './cedula'

describe('cedulaError', () => {
  test('acepta una cédula con dígito verificador correcto', () => {
    expect(cedulaError('1713175071')).toBeNull()
  })

  test('rechaza un dígito verificador incorrecto', () => {
    expect(cedulaError('1713175072')).toBe('La cédula no es una cédula ecuatoriana válida.')
  })

  test('rechaza una provincia que no existe', () => {
    expect(cedulaError('2500000000')).toBe('La cédula no es una cédula ecuatoriana válida.')
  })

  test('pide exactamente diez dígitos', () => {
    expect(cedulaError('12345')).toBe('La cédula debe tener 10 dígitos numéricos.')
    expect(cedulaError('17131750AB')).toBe('La cédula debe tener 10 dígitos numéricos.')
  })
})
