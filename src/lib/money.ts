const formatter = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' })

/** Valor en dólares como se lee en Ecuador: `$1.250,50`. */
export function formatMoney(value: number | null | undefined): string {
  return value === null || value === undefined || Number.isNaN(value) ? '—' : formatter.format(value)
}

/**
 * Monto escrito por la persona (`40`, `35,5`, `1.250,50` o `35.50`) → número con dos decimales como máximo,
 * o `null` si no es válido. Con coma, los puntos son de miles; sin coma, el punto es decimal.
 */
export function parseMoney(text: string): number | null {
  const clean = text.trim().replace(/\s|\$/g, '')
  if (!clean) return null
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null
  return Number(normalized)
}

/** Número → texto editable con coma decimal (`40` → `40,00`). */
export function toMoneyInput(value: number): string {
  return value.toFixed(2).replace('.', ',')
}
