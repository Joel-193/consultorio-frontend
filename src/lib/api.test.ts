import { describe, expect, test } from 'bun:test'
import { saveSession } from '@/auth/storage'
import { api, ApiError, MENSAJE_SIN_CONEXION, MENSAJE_SIN_PERMISO, setUnauthorizedHandler } from './api'
import { installLocalStorage, spy } from './test-utils'

const originalFetch = globalThis.fetch

function respond(status: number, body?: unknown) {
  globalThis.fetch = (async () =>
    body === undefined
      ? new Response(null, { status })
      : new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })) as typeof fetch
}

function sessionValida(token: string) {
  return { token, expiresAt: new Date(Date.now() + 60_000).toISOString(), user: {} as never }
}

describe('api', () => {
  test('envía el token Bearer cuando hay sesión', async () => {
    installLocalStorage()
    saveSession(sessionValida('7|secreto'))
    const fetchSpy = spy(async () => new Response(JSON.stringify({ data: [] }), { status: 200 }))
    globalThis.fetch = fetchSpy.fn as typeof fetch

    await api.get('/patients')

    const [, init] = fetchSpy.calls[0] as unknown as [URL, RequestInit]
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer 7|secreto')
    globalThis.fetch = originalFetch
  })

  test('un 401 borra la sesión, avisa al manejador y lanza ApiError 401', async () => {
    const storage = installLocalStorage()
    saveSession(sessionValida('7|secreto'))
    const onUnauthorized = spy(() => {})
    setUnauthorizedHandler(onUnauthorized.fn)
    respond(401, { message: 'Unauthenticated.' })

    const error = await api.get('/me').catch((caught: unknown) => caught)

    expect(error instanceof ApiError).toBe(true)
    expect((error as ApiError).status).toBe(401)
    expect(storage.has('sesion')).toBe(false)
    expect(onUnauthorized.calls.length).toBe(1)
    globalThis.fetch = originalFetch
  })

  test('un 401 del login no es sesión vencida', async () => {
    installLocalStorage()
    const onUnauthorized = spy(() => {})
    setUnauthorizedHandler(onUnauthorized.fn)
    respond(401, { message: 'Credenciales inválidas.' })

    await api.post('/login', { email: 'x', password: 'y' }, { auth: false }).catch(() => {})

    expect(onUnauthorized.calls.length).toBe(0)
    globalThis.fetch = originalFetch
  })

  test('un 422 deja los errores por campo listos para mostrar', async () => {
    respond(422, { message: 'Datos inválidos.', errors: { monto: ['El monto no puede superar el precio del servicio (40,00).'] } })

    const error = (await api.post('/payments', { monto: 80 }).catch((caught: unknown) => caught)) as ApiError

    expect(error.isValidation).toBe(true)
    expect(error.fieldError('monto')).toBe('El monto no puede superar el precio del servicio (40,00).')
    expect(error.fieldError('otro')).toBeUndefined()
    globalThis.fetch = originalFetch
  })

  test('un 403 usa el mensaje del servidor o el genérico', async () => {
    respond(403, { message: 'Solo el médico.' })
    expect(((await api.get('/x').catch((caught: unknown) => caught)) as ApiError).message).toBe('Solo el médico.')

    respond(403, {})
    expect(((await api.get('/x').catch((caught: unknown) => caught)) as ApiError).message).toBe(MENSAJE_SIN_PERMISO)
    globalThis.fetch = originalFetch
  })

  test('un error de red se convierte en status 0 con mensaje en español', async () => {
    globalThis.fetch = (async () => {
      throw new TypeError('Failed to fetch')
    }) as typeof fetch

    const error = (await api.get('/patients').catch((caught: unknown) => caught)) as ApiError

    expect(error.status).toBe(0)
    expect(error.message).toBe(MENSAJE_SIN_CONEXION)
    globalThis.fetch = originalFetch
  })

  test('un PDF se devuelve como blob', async () => {
    globalThis.fetch = (async () => new Response(new Blob(['%PDF-1.4']), { status: 200 })) as typeof fetch

    const file = await api.blob('/payments/1/receipt')

    expect(file instanceof Blob).toBe(true)
    expect(await file.text()).toBe('%PDF-1.4')
    globalThis.fetch = originalFetch
  })

  test('una respuesta 204 no intenta leer cuerpo', async () => {
    respond(204)

    expect(await api.delete('/patients/1')).toBeUndefined()
    globalThis.fetch = originalFetch
  })
})
