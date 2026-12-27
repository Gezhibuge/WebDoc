import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'

test('Sharp native runtime can encode, resize and inspect WebP images', async () => {
  const input = await sharp({
    create: {
      width: 96,
      height: 64,
      channels: 3,
      background: { r: 32, g: 96, b: 160 }
    }
  }).png().toBuffer()

  const output = await sharp(input)
    .resize({ width: 48, withoutEnlargement: true })
    .webp({ quality: 76 })
    .toBuffer()

  const metadata = await sharp(output).metadata()

  assert.equal(metadata.format, 'webp')
  assert.equal(metadata.width, 48)
  assert.equal(metadata.height, 32)
  assert.ok(output.byteLength > 0)
})

test('Sharp respects withoutEnlargement for small images', async () => {
  const input = await sharp({
    create: {
      width: 24,
      height: 16,
      channels: 3,
      background: '#336699'
    }
  }).png().toBuffer()

  const output = await sharp(input)
    .resize({ width: 640, withoutEnlargement: true })
    .webp()
    .toBuffer()

  const metadata = await sharp(output).metadata()
  assert.equal(metadata.width, 24)
  assert.equal(metadata.height, 16)
})
