import fs from 'node:fs'

const file = process.argv[2]
if (!file) {
  console.error('用法：node scripts/report-audit.mjs <npm-audit.json>')
  process.exit(2)
}

let report
try {
  report = JSON.parse(fs.readFileSync(file, 'utf8'))
} catch (error) {
  console.error('无法读取 npm audit JSON：', error instanceof Error ? error.message : String(error))
  process.exit(2)
}

if (report.error) {
  console.error('[npm-audit] npm audit 返回错误：', report.error.summary ?? report.error.message ?? '未知错误')
  process.exit(2)
}

if (
  !report ||
  typeof report !== 'object' ||
  !report.metadata?.vulnerabilities ||
  typeof report.vulnerabilities !== 'object' ||
  report.vulnerabilities === null
) {
  console.error('[npm-audit] 报告结构不完整，无法确认依赖安全状态。')
  process.exit(2)
}

const meta = report.metadata.vulnerabilities
console.log('[npm-audit] Critical ' + (meta.critical ?? 0) + ' | High ' + (meta.high ?? 0) + ' | Moderate ' + (meta.moderate ?? 0) + ' | Low ' + (meta.low ?? 0) + ' | Total ' + (meta.total ?? 0))

const rank = { critical: 0, high: 1, moderate: 2, low: 3, info: 4 }
const vulnerabilities = Object.entries(report.vulnerabilities ?? {})
  .sort((a, b) => (rank[a[1].severity] ?? 5) - (rank[b[1].severity] ?? 5) || a[0].localeCompare(b[0]))

for (const [name, item] of vulnerabilities) {
  let fix = '无自动修复建议'
  if (item.fixAvailable === true) fix = '可自动修复'
  else if (item.fixAvailable && typeof item.fixAvailable === 'object') {
    fix = '建议升级到 ' + (item.fixAvailable.name ?? name) + '@' + (item.fixAvailable.version ?? '未知版本')
    if (item.fixAvailable.isSemVerMajor) fix += '（主版本变更）'
  }
  const via = (item.via ?? []).map((entry) =>
    typeof entry === 'string' ? entry : entry.name + ': ' + (entry.title ?? entry.url ?? '安全公告')
  )
  console.log('- [' + item.severity + '] ' + name + ' | ' + (item.isDirect ? '直接依赖' : '传递依赖') + ' | ' + fix)
  if (item.range) console.log('  受影响版本：' + item.range)
  if (via.length) console.log('  公告：' + via.join('; '))
}
