let runtime
self.onmessage = async ({ data }) => {
  const logs = []
  try {
    if (!runtime) {
      const base = new URL(import.meta.env.BASE_URL + 'pyodide/', self.location.origin).href
      const { loadPyodide } = await import(/* @vite-ignore */ base + 'pyodide.mjs')
      runtime = await loadPyodide({ indexURL: base })
    }
    self.postMessage({ ready: true })
    runtime.setStdout({ batched: line => logs.push(line) })
    runtime.setStderr({ batched: line => logs.push(line) })
    const scope = runtime.toPy({})
    try {
      await runtime.runPythonAsync(data.code, { globals: scope })
      const solve = scope.get('solve')
      if (!solve) throw new Error('Définissez une fonction solve(input).')
      try {
        const result = solve(data.input)
        try { self.postMessage({ logs, result: String(result) }) }
        finally { result?.destroy?.() }
      } finally { solve.destroy?.() }
    } finally { scope.destroy() }
  } catch (error) {
    self.postMessage({ logs, error: error.message })
  }
}
