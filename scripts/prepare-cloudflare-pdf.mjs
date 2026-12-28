// Yoga ships an embedded WASM binary. Workers require a precompiled module.
// Derive the original locked bytes at build time; never fetch executable code.
import { readFile, writeFile } from "node:fs/promises"
import { createHash } from "node:crypto"
const yogaModuleUrl = new URL(import.meta.resolve("yoga-layout/load"))
const binarySource = new URL("../binaries/yoga-wasm-base64-esm.js", yogaModuleUrl)
const binaryOutput = new URL("../binaries/yoga.wasm", yogaModuleUrl)
const source = await readFile(binarySource, "utf8")
const encoded = source.match(/data:application\/octet-stream;base64,([A-Za-z0-9+/=]+)/)?.[1]
if (!encoded) throw new Error("Yoga WASM not found in pinned dependency")
const bytes = Buffer.from(encoded, "base64")
if (createHash("sha256").update(bytes).digest("hex") !== "7ba9c9483c8c38a468e9aef4a95ed72fad8a43594be8e5123eb3bdb6479edf5b") throw new Error("Unexpected Yoga WASM digest")
await writeFile(binaryOutput, bytes)
