const MAX_BYTES = 1024 * 1024
const TYPES = ['image/png', 'image/jpeg']
const SIZE = 256

/**
 * Valida la foto elegida (PNG o JPG, máx. 1 MB) y la recorta al centro en un cuadrado de 256×256 JPEG
 * (unos 10 KB), que es lo que se guarda en la base de datos.
 */
export async function prepareAvatar(file: File): Promise<Blob> {
  // El tipo del navegador sale de la extensión: se revisa además la firma del archivo (un .webp renombrado no pasa).
  if (!TYPES.includes(file.type) || !(await hasImageSignature(file))) {
    throw new Error('Solo se permiten imágenes PNG o JPG.')
  }
  if (file.size > MAX_BYTES) throw new Error('La imagen supera 1 MB.')

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('No se pudo leer la imagen.')
  }

  const side = Math.min(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No se pudo procesar la imagen.')
  // JPEG no tiene transparencia: el fondo de un PNG transparente queda blanco, no negro.
  context.fillStyle = '#fff'
  context.fillRect(0, 0, SIZE, SIZE)
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE)
  bitmap.close()

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo procesar la imagen.'))),
      'image/jpeg',
      0.85,
    ),
  )
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff]

/** ¿Los primeros bytes son de un PNG o de un JPEG? */
async function hasImageSignature(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  const startsWith = (signature: number[]) => signature.every((byte, index) => bytes[index] === byte)
  return startsWith(PNG_SIGNATURE) || startsWith(JPEG_SIGNATURE)
}
