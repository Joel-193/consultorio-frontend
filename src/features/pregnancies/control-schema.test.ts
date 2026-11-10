import { expect, test } from 'bun:test'
import { ApiError } from '@/lib/api'
import { controlGeneralError } from './control-schema'

const err422 = (errors: Record<string, string[]>) => new ApiError(422, 'Los datos no son válidos.', errors)

test('errors.control (control vacío o embarazo cerrado) es el error general del formulario', () => {
  expect(controlGeneralError(err422({ control: ['Ingrese al menos un dato del control prenatal.'] }))).toBe(
    'Ingrese al menos un dato del control prenatal.',
  )
})

test('también fecha y consultation_id, que no tienen campo propio', () => {
  expect(controlGeneralError(err422({ fecha: ['Fuera del embarazo.'] }))).toBe('Fuera del embarazo.')
  expect(controlGeneralError(err422({ consultation_id: ['Ya vinculada.'] }))).toBe('Ya vinculada.')
})

test('null si el error tiene campo propio o no es 422', () => {
  expect(controlGeneralError(err422({ peso: ['Máximo 300.'] }))).toBeNull()
  expect(controlGeneralError(new ApiError(500, 'Error'))).toBeNull()
  expect(controlGeneralError(new Error('x'))).toBeNull()
})
