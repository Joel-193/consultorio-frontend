/**
 * Tipos mínimos de `bun:test` (el runner que trae bun; `bun test`), para que `tsc -b` revise los tests
 * sin instalar `@types/bun`. Agregar aquí los matchers que se vayan usando.
 */
declare module 'bun:test' {
  interface Matchers {
    toBe(expected: unknown): void
    toEqual(expected: unknown): void
    toContain(expected: unknown): void
    toBeNull(): void
    toBeUndefined(): void
    not: Matchers
  }
  export function describe(name: string, fn: () => void): void
  export function test(name: string, fn: () => void | Promise<void>): void
  export function expect(actual: unknown): Matchers
}
