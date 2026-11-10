import { expect, test } from 'bun:test'
import { autorNotificacion, enlaceEmbarazo } from './notification-links'

test('autor: nombre y rol, o «Sistema» si creado_por es null', () => {
  expect(autorNotificacion({ creado_por: { id: 1, nombre: 'Ana Ruiz', rol: 'secretaria' } })).toBe('Ana Ruiz (Secretaria)')
  expect(autorNotificacion({ creado_por: null })).toBe('Sistema')
})

test('embarazo_sin_cierre enlaza a la pestaña Embarazos de la paciente', () => {
  expect(enlaceEmbarazo({ tipo: 'embarazo_sin_cierre', patient_id: 7 })).toBe('/patients/7?tab=embarazos')
  expect(enlaceEmbarazo({ tipo: 'embarazo_sin_cierre' })).toBeNull()
  expect(enlaceEmbarazo({ tipo: 'turno_editado' })).toBeNull()
})
