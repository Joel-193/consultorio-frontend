import { describe, expect, test } from 'bun:test'
import { installLocalStorage } from '@/lib/test-utils'
import { clearSession, readSession, saveSession, type StoredSession } from './storage'


const session = (expiresAt: string): StoredSession => ({
  token: '1|abc',
  expiresAt,
  user: { id: 1, nombre: 'Ana', email: 'ana@consultorio.test', rol: 'secretaria', activo: true } as StoredSession['user'],
})

describe('readSession', () => {
  test('devuelve la sesión mientras no venza', () => {
    installLocalStorage()
    saveSession(session(new Date(Date.now() + 60_000).toISOString()))

    expect(readSession()?.token).toBe('1|abc')
  })

  test('una sesión vencida no se devuelve y se borra', () => {
    const memory = installLocalStorage()
    saveSession(session(new Date(Date.now() - 1_000).toISOString()))

    expect(readSession()).toBeNull()
    expect(memory.has('sesion')).toBe(false)
  })

  test('un dato corrupto no rompe la lectura', () => {
    const memory = installLocalStorage()
    memory.set('sesion', '{no es json')

    expect(readSession()).toBeNull()
  })

  test('clearSession quita la sesión guardada', () => {
    installLocalStorage()
    saveSession(session(new Date(Date.now() + 60_000).toISOString()))
    clearSession()

    expect(readSession()).toBeNull()
  })
})
