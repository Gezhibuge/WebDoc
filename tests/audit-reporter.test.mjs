import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

const script = path.resolve('scripts/report-audit.mjs')

function runReport(report) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'webdoc-audit-'))
  const file = path.join(directory, 'audit.json')
  fs.writeFileSync(file, JSON.stringify(report))
  try {
    return spawnSync(process.execPath, [script, file], { encoding: 'utf8' })
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
}

test('audit reporter rejects npm audit operational errors', () => {
  const result = runReport({ error: { code: 'ECONNRESET', summary: 'network unavailable' } })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /npm audit 返回错误/)
})

test('audit reporter rejects incomplete JSON reports', () => {
  const result = runReport({ metadata: {}, vulnerabilities: {} })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /报告结构不完整/)
})

test('audit reporter accepts a complete clean report', () => {
  const result = runReport({
    metadata: { vulnerabilities: { critical: 0, high: 0, moderate: 0, low: 0, total: 0 } },
    vulnerabilities: {}
  })
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /Critical 0/)
})

test('audit reporter prints actionable details for known vulnerabilities', () => {
  const result = runReport({
    metadata: { vulnerabilities: { critical: 1, high: 0, moderate: 0, low: 0, total: 1 } },
    vulnerabilities: {
      example: {
        severity: 'critical',
        isDirect: false,
        range: '<1.0.0',
        fixAvailable: { name: 'example', version: '1.0.0', isSemVerMajor: false },
        via: [{ name: 'example', title: 'Example security issue' }]
      }
    }
  })
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /建议升级到 example@1.0.0/)
  assert.match(result.stdout, /Example security issue/)
})
