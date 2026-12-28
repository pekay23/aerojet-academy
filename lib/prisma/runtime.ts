import 'server-only'
import * as nodeRuntime from '@prisma/client'

// Workers require a statically bundled WebAssembly module. Keep the Node
// client for standalone builds and select the edge compiler at build time.
export const runtime: typeof nodeRuntime =
  // The conditional require keeps the edge WASM client statically bundleable only on Workers.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  process.env.BUILD_FOR_CLOUDFLARE === '1' ? require('@prisma/client/edge') : nodeRuntime
