import crypto from 'node:crypto'

export const VARIANT_QUALITY = 76

export function imageVariantHash(buffer) {
  return crypto
    .createHash('sha1')
    .update(buffer)
    .update(String(VARIANT_QUALITY))
    .digest('hex')
    .slice(0, 10)
}
