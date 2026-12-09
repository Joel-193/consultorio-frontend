// Recorridos end-to-end (F-04): login por rol, crear una cita y registrar un pago.
// La API se simula con page.route: no se toca ningún backend ni la base de datos.
// Uso: bun run e2e   (requiere el frontend en E2E_BASE, por defecto http://localhost:4173)
import { chromium } from 'playwright-core'

const BASE = process.env.E2E_BASE ?? 'http://localhost:4173'
const API = 'http://localhost:8000/api'
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
const HOY = '2026-11-09'

const USUARIOS = {
  'medico@consultorio.test': { id: 2, nombre: 'Dr. Prueba', email: 'medico@consultorio.test', rol: 'medico', activo: true, telefono: null, foto: null, created_at: HOY },
  'secretaria@consultorio.test': { id: 3, nombre: 'Sec. Prueba', email: 'secretaria@consultorio.test', rol: 'secretaria', activo: true, telefono: null, foto: null, created_at: HOY },
  'admin@consultorio.test': { id: 1, nombre: 'Administrador', email: 'admin@consultorio.test', rol: 'admin', activo: true, telefono: null, foto: null, created_at: HOY },
}

const paginado = (data) => ({
  data,
  links: { first: null, last: null, prev: null, next: null },
  meta: { current_page: 1, from: data.length ? 1 : null, last_page: 1, per_page: 20, to: data.length || null, total: data.length, path: '', links: [] },
})

const PACIENTE = { id: 1, numero_historia: 'HC-000001', cedula: '1713175071', nombres: 'Ana', apellidos: 'Pérez', nombre_completo: 'Ana Pérez', fecha_nacimiento: '1990-01-01', edad: 36, telefono: '0990000001', email: null, direccion: null, ocupacion: null, estado_civil: null, created_at: HOY, updated_at: HOY, deleted_at: null }
const SERVICIO = { id: 1, nombre: 'Control prenatal', descripcion: null, precio: 40, activo: true }

/** Estado de la API simulada durante un recorrido. */
function nuevoEstado() {
  return { escrituras: [] }
}

async function abrir(browser, estado) {
  const context = await browser.newContext({ locale: 'es-EC', timezoneId: 'America/Guayaquil', viewport: { width: 1280, height: 900 } })
  const page = await context.newPage()
  await page.route(`${API}/**`, async (route) => {
    const request = route.request()
    const method = request.method()
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    const url = new URL(request.url())
    const path = url.pathname.replace('/api', '')
    const json = (body, status = 200) => route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) })

    if (method !== 'GET') estado.escrituras.push({ method, path, body: request.postData() })

    if (path === '/login' && method === 'POST') {
      const { email } = JSON.parse(request.postData())
      const user = USUARIOS[email]
      if (!user) return json({ message: 'Las credenciales no son correctas.', errors: { email: ['Las credenciales no son correctas.'] } }, 422)
      return json({ token: `1|${user.id}`, expires_at: new Date(Date.now() + 8 * 3600_000).toISOString(), user })
    }
    if (path === '/me') return json({ data: estado.usuario })
    if (path === '/patients') return json(paginado([PACIENTE]))
    if (path === '/services') return json({ data: [SERVICIO] })
    if (path === '/schedule/available-slots') {
      return json({ data: { fecha: url.searchParams.get('date'), duracion_cita: 30, paso_minutos: 15, duracion_minima: 15, horarios: ['09:00', '09:30', '10:00'], intervalos: [{ inicio: '09:00', fin: '12:00' }], mensaje: null } })
    }
    if (path === '/appointments' && method === 'POST') {
      const body = JSON.parse(request.postData())
      return json({ data: { id: 501, ...body, estado: 'programada', patient: PACIENTE } }, 201)
    }
    if (path === '/payments' && method === 'POST') {
      const body = JSON.parse(request.postData())
      return json({ data: { id: 701, ...body, estado: 'pagado' } }, 201)
    }
    // Resto de listados y resúmenes: vacíos, con la forma de la API.
    return json(paginado([]))
  })
  return { context, page }
}

async function iniciarSesion(page, email) {
  await page.goto(`${BASE}/login`)
  await page.getByLabel('Correo electrónico').fill(email)
  await page.getByLabel('Contraseña').fill('password')
  await page.getByRole('button', { name: 'Ingresar' }).click()
}

/** Ejecuta un paso y, si falla, dice cuál era. */
async function paso(nombre, accion) {
  try {
    return await accion()
  } catch (error) {
    const primera = String(error.message).split(String.fromCharCode(10))[0]
    throw new Error(nombre + ': ' + primera)
  }
}

const RECORRIDOS = []

RECORRIDOS.push({
  nombre: 'login por rol: el menú muestra solo lo permitido',
  run: async (browser, esperar) => {
    for (const [email, menuVisible, menuOculto] of [
      ['medico@consultorio.test', '/patients', '/audit'],
      ['secretaria@consultorio.test', '/appointments', '/users'],
      ['admin@consultorio.test', '/users', '/patients'],
    ]) {
      const estado = nuevoEstado()
      estado.usuario = USUARIOS[email]
      const { context, page } = await abrir(browser, estado)
      try {
        await iniciarSesion(page, email)
        await page.waitForURL(`${BASE}/`)
        await page.locator(`a[href="${menuVisible}"]`).first().waitFor({ timeout: 10_000 }).catch(() => {})
        esperar((await page.locator(`a[href="${menuVisible}"]`).count()) > 0, `${email}: falta el enlace ${menuVisible}`)
        esperar((await page.locator(`a[href="${menuOculto}"]`).count()) === 0, `${email}: se ve el enlace ${menuOculto}`)
      } finally {
        await context.close()
      }
    }
  },
})

RECORRIDOS.push({
  nombre: 'secretaria agenda una cita y el servidor recibe los datos',
  run: async (browser, esperar) => {
    const estado = nuevoEstado()
    estado.usuario = USUARIOS['secretaria@consultorio.test']
    const { context, page } = await abrir(browser, estado)
    try {
      await iniciarSesion(page, 'secretaria@consultorio.test')
      await page.waitForURL(`${BASE}/`)
      await page.goto(`${BASE}/appointments/new`)

      await page.locator('#patient_id').waitFor()
      await paso('elegir paciente', () => page.locator('#patient_id').click())
      await paso('buscar paciente Ana', () => page.getByLabel('Buscar paciente').fill('Ana'))
      await paso('elegir paciente Ana Pérez', () => page.getByRole('option', { name: /Pérez/ }).click())

      await paso('fecha de la cita', () => page.locator('#fecha').fill('2026-12-21'))
      await paso('hora de inicio 09:00', () => page.locator('#hora_inicio').click())
      await paso('opción 09:00', () => page.getByRole('option', { name: '09:00' }).click())
      await paso('hora de fin 09:30', () => page.locator('#hora_fin').click())
      await paso('opción 09:30', () => page.getByRole('option', { name: /09:30/ }).first().click())

      await paso('agendar la cita', () => page.getByRole('button', { name: 'Agendar cita' }).click())
      await page.waitForFunction(() => location.pathname.startsWith('/appointments') && location.pathname !== '/appointments/new', null, { timeout: 10_000 })

      const alta = estado.escrituras.find((e) => e.method === 'POST' && e.path === '/appointments')
      esperar(Boolean(alta), 'no se envió POST /appointments')
      if (alta) {
        const body = JSON.parse(alta.body)
        esperar(body.patient_id === 1 && body.fecha === '2026-12-21' && body.hora_inicio === '09:00', `datos de la cita: ${alta.body}`)
      }
    } finally {
      await context.close()
    }
  },
})

RECORRIDOS.push({
  nombre: 'secretaria registra un pago en efectivo con el precio del servicio',
  run: async (browser, esperar) => {
    const estado = nuevoEstado()
    estado.usuario = USUARIOS['secretaria@consultorio.test']
    const { context, page } = await abrir(browser, estado)
    try {
      await iniciarSesion(page, 'secretaria@consultorio.test')
      await page.waitForURL(`${BASE}/`)
      await page.goto(`${BASE}/payments`)

      await paso('abrir Registrar pago', () => page.getByRole('button', { name: 'Registrar pago' }).first().click())
      await paso('elegir paciente', () => page.locator('#patient_id').click())
      await paso('buscar paciente Ana', () => page.getByLabel('Buscar paciente').fill('Ana'))
      await paso('elegir paciente Ana Pérez', () => page.getByRole('option', { name: /Pérez/ }).click())
      await paso('servicio', () => page.locator('#service_id').click())
      await paso('servicio Control prenatal', () => page.getByRole('option', { name: /Control prenatal/ }).click())
      await paso('monto', () => page.locator('#monto').fill('80'))
      await paso('registrar el pago', () => page.getByRole('button', { name: 'Registrar pago' }).last().click())

      const mensaje = page.getByText('No puede superar el precio del servicio', { exact: false })
      esperar(await mensaje.isVisible(), 'no se mostró el tope de 40,00 al monto 80')
      esperar(estado.escrituras.every((e) => e.path !== '/payments'), 'se envió un pago por encima del precio')

      await paso('monto', () => page.locator('#monto').fill('40'))
      await paso('forma de pago efectivo', () => page.getByRole('radio', { name: /Efectivo/ }).click())
      await paso('registrar el pago', () => page.getByRole('button', { name: 'Registrar pago' }).last().click())
      await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), null, { timeout: 10_000 })

      const pago = estado.escrituras.find((e) => e.method === 'POST' && e.path === '/payments')
      esperar(Boolean(pago), 'no se envió POST /payments con 40,00')
      if (pago) esperar(JSON.parse(pago.body).monto === 40, `monto enviado: ${pago.body}`)
    } finally {
      await context.close()
    }
  },
})

async function main() {
  const launchOptions = process.env.E2E_CHROMIUM ? { executablePath: process.env.E2E_CHROMIUM } : { channel: 'msedge' }
  const browser = await chromium.launch({ headless: true, ...launchOptions })
  let fallos = 0
  try {
    for (const recorrido of RECORRIDOS) {
      const errores = []
      const esperar = (condicion, mensaje) => {
        if (!condicion) errores.push(mensaje)
      }
      try {
        await recorrido.run(browser, esperar)
      } catch (error) {
        errores.push(error.message.split('\n')[0])
      }
      if (errores.length) {
        fallos++
        console.log(`FALLA  ${recorrido.nombre}\n       ${errores.join('\n       ')}`)
      } else {
        console.log(`OK     ${recorrido.nombre}`)
      }
    }
  } finally {
    await browser.close()
  }
  if (fallos) process.exit(1)
}

main()
