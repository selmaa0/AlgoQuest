self.onmessage = ({ data }) => {
  const logs = []
  const format = value => typeof value === 'string' ? value : JSON.stringify(value) ?? String(value)
  const output = { log: (...values) => logs.push(values.map(format).join(' ')), error: (...values) => logs.push(values.map(format).join(' ')), warn: (...values) => logs.push(values.map(format).join(' ')) }
  try {
    const execute = new Function('input', 'console', '"use strict";\n' + data.code + '\n; if (typeof solve !== "function") throw new Error("Définissez une fonction solve(input)."); return solve(input);')
    const result = execute(data.input, output)
    self.postMessage({ logs, result: format(result) })
  } catch (error) {
    self.postMessage({ logs, error: error.message })
  }
}
