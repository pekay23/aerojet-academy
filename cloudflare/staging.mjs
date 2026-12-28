import app from '../.open-next/worker.js'
import { isStagingAuthorized, isStagingCronPath, stripStagingCredentials } from './access-gate.mjs'

export default {
  async fetch(request, env, ctx) {
    if (!(await isStagingAuthorized(request, env)))
      return new Response('Not Found', { status: 404 })
    if (isStagingCronPath(new URL(request.url).pathname))
      return new Response('Not Found', { status: 404 })
    const clean = stripStagingCredentials(request)
    if (['GET', 'HEAD'].includes(clean.method)) {
      const assets = await env.ASSETS.fetch(clean.clone())
      if (assets.status !== 404) return assets
    }
    return app.fetch(clean, env, ctx)
  },
}
