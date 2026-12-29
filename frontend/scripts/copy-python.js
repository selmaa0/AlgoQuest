import { mkdir, copyFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const target = fileURLToPath(new URL('../public/pyodide/', import.meta.url))
await mkdir(target, { recursive: true })
for (const name of ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']) {
  await copyFile(fileURLToPath(import.meta.resolve('pyodide/' + name)), join(target, name))
}
