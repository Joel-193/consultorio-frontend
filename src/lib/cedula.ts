/**
 * Validación de cédula ecuatoriana, igual a `App\Rules\CedulaEcuatoriana` del backend:
 * 10 dígitos, provincia 01–24 o 30, tercer dígito < 6 y dígito verificador módulo 10.
 * Devuelve el mensaje de error o null si es válida.
 */
export function cedulaError(value: string): string | null {
  if (!/^\d{10}$/.test(value)) return 'La cédula debe tener 10 dígitos numéricos.'

  const province = Number(value.slice(0, 2))
  const validProvince = (province >= 1 && province <= 24) || province === 30
  if (!validProvince || Number(value[2]) >= 6 || checkDigit(value.slice(0, 9)) !== Number(value[9])) {
    return 'La cédula no es una cédula ecuatoriana válida.'
  }
  return null
}

function checkDigit(firstNine: string): number {
  let sum = 0
  for (let i = 0; i < firstNine.length; i++) {
    const product = Number(firstNine[i]) * (i % 2 === 0 ? 2 : 1)
    sum += product > 9 ? product - 9 : product
  }
  return (10 - (sum % 10)) % 10
}
