import app from '../.open-next/worker.js'
import { isIsolatedStagingDatabase, isStagingBlockedIntegrationPath, stagingAppBindings, isolateStagingProcess } from './staging-isolation.mjs'
import { isStagingAuthorized, isStagingCronPath, stripStagingCredentials } from './access-gate.mjs'

export default {
  async fetch(request, env, ctx) {
    if (!(await isStagingAuthorized(request, env)))
      return new Response('Not Found', { status: 404 })
    const pathname = new URL(request.url).pathname
    if (isStagingCronPath(pathname) || isStagingBlockedIntegrationPath(pathname))
      return new Response('Not Found', { status: 404 })
    if (!isIsolatedStagingDatabase(env))
      return new Response('Staging unavailable', { status: 503 })
    const bindings = stagingAppBindings(env)
    isolateStagingProcess(bindings)
    const clean = stripStagingCredentials(request)
    if (['GET', 'HEAD'].includes(clean.method)) {
      const assets = await env.ASSETS.fetch(clean.clone())
      if (assets.status !== 404) return assets
    }
    return app.fetch(clean, bindings, ctx)
  },
}
