import { getCloudflareContext } from '@opennextjs/cloudflare'

type Options = {
  width?: number
  format: 'jpeg' | 'webp' | 'avif' | 'png'
  quality: number
  watermark?: boolean
  stripMetadata?: boolean
}

export async function transformImage(data: ArrayBuffer, options: Options) {
  const { width, quality, format, watermark, stripMetadata = true } = options
  const date = new Date().toISOString().slice(0, 10)
  let env: CloudflareEnv | undefined
  try {
    env = getCloudflareContext().env
  } catch {
    // Next dev and standalone Node don't install the OpenNext context.
  }

  if (env) {
    const images = env.IMAGES
    if (!images) throw new Error('Missing IMAGES binding')
    // Workers Images strips metadata by default on re-encoding.
    let pipeline = images.input(new Blob([data]).stream())
    if (width) pipeline = pipeline.transform({ width, fit: 'scale-down' })
    if (watermark) {
      const font = {
        url: 'https://cdn.jsdelivr.net/npm/@fontsource/inter@5.2.5/files/inter-latin-400-normal.woff2',
      }
      const label = images.text('© Aerojet Academy', { font, size: 12, color: 'white' })
      const stamp = images.text(date, { font, size: 9, color: 'white' })
      pipeline = pipeline
        .draw(label, { left: 10, top: 10, opacity: 0.4 })
        .draw(stamp, { left: 10, top: 32, opacity: 0.4 })
    }
    const output = await pipeline.output({ format: `image/${format}`, quality })
    return output.response().body as ReadableStream<Uint8Array>
  }

  // Keep native binaries out of the Worker bundle. Next standalone includes sharp.
  const load = process.getBuiltinModule('module').createRequire(`${process.cwd()}/package.json`)
  const sharp: typeof import('sharp').default = load('sharp')
  let pipeline = sharp(Buffer.from(data))
  if (!stripMetadata) pipeline = pipeline.keepMetadata()
  if (width) pipeline = pipeline.resize({ width, withoutEnlargement: true })
  if (watermark) {
    const input = Buffer.from(`<svg width="180" height="55" xmlns="http://www.w3.org/2000/svg">
      <g fill="white" opacity=".4" font-family="sans-serif">
        <text x="10" y="26" font-size="16">© Aerojet Academy</text>
        <text x="10" y="44" font-size="12">${date}</text>
      </g></svg>`)
    pipeline = pipeline.composite([{ input, top: 0, left: 0 }])
  }
  return new Uint8Array(await pipeline[format]({ quality }).toBuffer())
}
