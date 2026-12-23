import { transformImage } from '@/lib/storage/image-transform'
import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth/auth-options'
import { getStorageAdapter } from '@/lib/storage/proxy'

/**
 * Image transformation API route.
 *
 * Fetches an image from UploadThing (or any HTTP-accessible storage) via the
 * active storage adapter, applies transformations (watermark, resize, EXIF
 * stripping), and returns the processed image.
 *
 * Query params:
 *   - url:      The UploadThing / remote image URL (required)
 *   - w:        Optional max width (e.g. 800)
 *   - watermark: Set to "true" to overlay an "© Aerojet Academy" mark
 *   - strip:    Set to "true" to strip EXIF/metadata (default: true)
 *   - q:        Quality 1-100 (default: 85)
 *   - format:   Output format: webp, jpeg, png, avif (default: webp)
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const imageUrl = searchParams.get('url')
  const width = searchParams.get('w')
  const addWatermark = searchParams.get('watermark') === 'true'
  const stripMetadata = searchParams.get('strip') !== 'false'
  const quality = Math.min(100, Math.max(1, parseInt(searchParams.get('q') || '85', 10)))
  const format = (searchParams.get('format') || 'webp') as 'webp' | 'jpeg' | 'png' | 'avif'

  if (!imageUrl) {
    return new NextResponse(JSON.stringify({ error: 'Missing url parameter' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  if (
    !Number.isFinite(quality) ||
    (width && (!Number.isInteger(Number(width)) || Number(width) < 1 || Number(width) > 12000))
  ) {
    return NextResponse.json({ error: 'Invalid image parameters' }, { status: 400 })
  }

  // ── 1. Authenticate (staff only) ──
  const session = await getServerSession(authOptions)
  if (!session?.user) {
    return new NextResponse(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  const role = session.user.role as string
  const isStaff = ['SUPER_ADMIN', 'ADMIN', 'STAFF', 'INSTRUCTOR', 'EXAMINER'].includes(role)
  if (!isStaff) {
    return new NextResponse(JSON.stringify({ error: 'Forbidden' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  if (!['jpeg', 'png', 'webp', 'avif'].includes(format)) {
    return NextResponse.json({ error: 'Invalid image format' }, { status: 400 })
  }

  // ── 2. Fetch the image via the active storage adapter ──
  const adapter = getStorageAdapter()
  let data: ArrayBuffer

  try {
    const result = await adapter.fetch(imageUrl)
    data = result.data
  } catch (err: unknown) {
    console.error(
      '[image-transform] fetch error:',
      err instanceof Error ? err.message : String(err)
    )
    return new NextResponse(JSON.stringify({ error: 'Image not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    })
  }

  try {
    const output = await transformImage(data, {
      width: width ? Number(width) : undefined,
      format,
      quality,
      watermark: addWatermark,
      stripMetadata,
    })
    return new NextResponse(output, {
      headers: {
        'Content-Type': `image/${format}`,
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
        'X-Image-Transformed': 'true',
      },
    })
  } catch (err: unknown) {
    console.error(
      '[image-transform] processing error:',
      err instanceof Error ? err.message : String(err)
    )
    return new NextResponse(JSON.stringify({ error: 'Image processing failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}
