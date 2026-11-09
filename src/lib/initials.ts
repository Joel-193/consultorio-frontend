/** Iniciales del nombre, sin título inicial («Dr.», «Dra.», «Lcda.»): «Dr. Freddy Pin P.» → «FP». */
export function initials(nombre: string) {
  const words = nombre.trim().split(/\s+/).filter(Boolean)
  const sinTitulo = words.length > 1 && words[0].endsWith('.') ? words.slice(1) : words
  return (
    sinTitulo
      .slice(0, 2)
      .map((word) => word[0])
      .join('')
      .toUpperCase() || '?'
  )
}
