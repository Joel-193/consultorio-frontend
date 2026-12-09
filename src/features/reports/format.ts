const porcentaje = new Intl.NumberFormat('es-EC', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** Tasa de la API (`25` → `25,0 %`); sin valor (nada resuelto todavía) muestra una raya. */
export function formatRate(rate: number | null | undefined): string {
  return rate === null || rate === undefined ? '—' : `${porcentaje.format(rate)} %`
}

/** Parte de `cantidad` en `total`, de 0 a 100 (0 si no hay total). */
export function shareOf(cantidad: number, total: number): number {
  return total > 0 ? (cantidad * 100) / total : 0
}

/** Singular o plural según la cantidad: `1 paciente`, `3 pacientes`. */
export function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`
}
