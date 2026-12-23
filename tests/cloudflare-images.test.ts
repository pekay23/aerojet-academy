// @vitest-environment node
import { describe, it, expect, vi } from 'vitest'
import { getPDFSettings } from '@/lib/pdf-settings'
import { transformImage } from '@/lib/storage/image-transform'
import sharp from 'sharp'

const context = vi.hoisted(() => vi.fn())
vi.mock('@opennextjs/cloudflare', () => ({ getCloudflareContext: context }))
vi.mock('@/lib/system-settings', () => ({ getSystemSettings: async () => ({}) }))

describe('Cloudflare images', () => {
  it('reads both PDF assets through the binding and checks magic bytes', async () => {
    const fetch = vi.fn(async () => new Response(new Uint8Array([137, 80, 78, 71])))
    context.mockReturnValue({ env: { ASSETS: { fetch } } })
    const result = await getPDFSettings('')
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(result.logoUrl).toBe('data:image/png;base64,iVBORw==')
    expect(result.watermarkUrl).toBe(result.logoUrl)
  })

  it('uses the binding for resize and watermark with output format', async () => {
    const pipeline = {
      transform: vi.fn().mockReturnThis(),
      draw: vi.fn().mockReturnThis(),
      output: vi.fn(async () => ({ response: () => new Response('image') })),
    }
    const images = { input: vi.fn(() => pipeline), text: vi.fn(() => pipeline) }
    context.mockReturnValue({ env: { IMAGES: images } })
    const result = await transformImage(new ArrayBuffer(4), {
      width: 320,
      format: 'webp',
      quality: 80,
      watermark: true,
    })
    expect(pipeline.transform).toHaveBeenCalledWith({ width: 320, fit: 'scale-down' })
    expect(pipeline.draw).toHaveBeenCalledTimes(2)
    expect(pipeline.output).toHaveBeenCalledWith({ format: 'image/webp', quality: 80 })
    expect(await new Response(result).text()).toBe('image')
  })

  it('supports standalone Node with real assets and a real resize', async () => {
    context.mockImplementation(() => {
      throw new Error('Node')
    })
    const { logoUrl, watermarkUrl } = await getPDFSettings('')
    expect(logoUrl).toMatch(/^data:image\/png/)
    expect(watermarkUrl).toMatch(/^data:image\/png/)
    const data = await (await fetch(logoUrl)).arrayBuffer()
    const image = await transformImage(data, {
      width: 200,
      format: 'jpeg',
      quality: 90,
      watermark: true,
    })
    const info = await sharp(await new Response(image).arrayBuffer()).metadata()
    expect(info).toMatchObject({ width: 200, format: 'jpeg' })
  })
})
