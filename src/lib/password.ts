import { z } from 'zod'

/**
 * `VITE_PASSWORD_STRICT=true` exige mayúscula, minúscula, número y símbolo (como PASSWORD_STRICT del backend).
 * En desarrollo va en `false`: basta con 8 caracteres.
 */
export const PASSWORD_STRICT = import.meta.env.VITE_PASSWORD_STRICT === 'true'

export interface PasswordRule {
  id: string
  label: string
  test: (value: string) => boolean
}

const MIN_LENGTH: PasswordRule = {
  id: 'min',
  label: 'Mínimo 8 caracteres',
  test: (v) => v.length >= 8,
}

const STRICT_RULES: PasswordRule[] = [
  MIN_LENGTH,
  {
    id: 'upper',
    label: 'Una letra mayúscula (A-Z)',
    test: (v) => /\p{Lu}/u.test(v),
  },
  {
    id: 'lower',
    label: 'Una letra minúscula (a-z)',
    test: (v) => /\p{Ll}/u.test(v),
  },
  { id: 'number', label: 'Un número (0-9)', test: (v) => /\d/.test(v) },
  {
    id: 'symbol',
    label: 'Un símbolo (ej. ! @ # $ %)',
    test: (v) => /[^\p{L}\p{N}\s]/u.test(v),
  },
]

/** Requisitos activos según `VITE_PASSWORD_STRICT`. */
export const PASSWORD_RULES: PasswordRule[] = PASSWORD_STRICT ? STRICT_RULES : [MIN_LENGTH]

/** Contraseña nueva: cumple todos los requisitos activos. */
export const passwordSchema = z
  .string()
  .refine((value) => PASSWORD_RULES.every((rule) => rule.test(value)), 'La contraseña no cumple los requisitos.')
