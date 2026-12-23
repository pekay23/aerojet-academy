import 'server-only'
import { getCloudflareContext } from '@opennextjs/cloudflare'

/** Workers cannot reuse socket-backed clients across requests. */
export function workerRequest(): object | undefined {
  if (
    process.env.BUILD_FOR_CLOUDFLARE === '1' ||
    globalThis.navigator?.userAgent === 'Cloudflare-Workers' ||
    process.env.CLOUDFLARE_WORKER === '1' ||
    process.env.CF_PAGES === '1' ||
    process.env.CLOUDFLARE_PAGES === '1'
  ) {
    return getCloudflareContext().ctx
  }
}
