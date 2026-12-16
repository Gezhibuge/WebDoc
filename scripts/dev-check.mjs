import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const astro = fileURLToPath(new URL('../node_modules/astro/bin/astro.mjs', import.meta.url))
const children = ['check', 'dev'].map((command) =>
  spawn(process.execPath, [astro, command, ...(command === 'check' ? ['--watch'] : [])], {
    stdio: 'inherit'
  })
)
let stopping = false

for (const child of children) {
  child.once('error', (error) => {
    console.error(error)
    process.exitCode = 1
    stop()
  })
  child.once('exit', (code) => {
    if (!stopping) {
      process.exitCode = code ?? 1
      stop()
    }
  })
}

function stop() {
  if (stopping) return
  stopping = true
  for (const child of children) if (child.exitCode === null) child.kill()
}

process.once('SIGINT', stop)
process.once('SIGTERM', stop)
