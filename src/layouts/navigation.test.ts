import { describe, expect, test } from 'bun:test'
import { canAccess, findNavItem } from './navigation'

describe('canAccess', () => {
  test('la auditoría es solo para el admin', () => {
    expect(canAccess('/audit', 'admin')).toBe(true)
    expect(canAccess('/audit', 'medico')).toBe(false)
    expect(canAccess('/audit', 'secretaria')).toBe(false)
  })

  test('el estado del sistema es solo para el admin', () => {
    expect(canAccess('/estado', 'admin')).toBe(true)
    expect(canAccess('/estado', 'secretaria')).toBe(false)
  })

  test('los pacientes no son para el admin', () => {
    expect(canAccess('/patients/5', 'medico')).toBe(true)
    expect(canAccess('/patients/5', 'admin')).toBe(false)
  })

  test('una ruta fuera del menú se deja pasar (la página decide)', () => {
    expect(canAccess('/ruta-que-no-existe', 'secretaria')).toBe(true)
  })
})

describe('findNavItem', () => {
  test('encuentra la opción del menú de una ruta anidada', () => {
    expect(findNavItem('/patients/5')?.to).toBe('/patients')
  })
})
