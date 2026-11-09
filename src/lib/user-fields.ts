import { z } from 'zod'

/** Nombre del personal: obligatorio (igual que el backend). */
export const nombreSchema = z.string().trim().min(1, 'Ingrese el nombre.').max(255, 'Máximo 255 caracteres.')

/** Celular del personal: 10 dígitos que empiezan con 09 (regla `User::TELEFONO_RULES` del backend). */
export const telefonoSchema = z
  .string()
  .trim()
  .min(1, 'Ingrese el celular.')
  .regex(/^09\d{8}$/, 'Ingrese un celular de 10 dígitos que empiece con 09.')
