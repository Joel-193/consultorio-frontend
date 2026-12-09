/** Almacenamiento en memoria con la forma de `localStorage`, para las pruebas sin navegador. */
export function installLocalStorage(): Map<string, string> {
  const memory = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => void memory.set(key, value),
      removeItem: (key: string) => void memory.delete(key),
    },
  })
  return memory
}

/** Función que anota cada llamada (sustituto de `mock` de bun para tipos). */
export function spy<A extends unknown[], R>(implementation: (...args: A) => R) {
  const calls: A[] = []
  const fn = (...args: A) => {
    calls.push(args)
    return implementation(...args)
  }
  return { fn, calls }
}
