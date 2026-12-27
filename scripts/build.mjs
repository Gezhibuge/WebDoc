import { spawnSync } from 'node:child_process'

const run = (args) =>
  spawnSync(process.execPath, args, {
    cwd: process.cwd(),
    env: process.env,
    encoding: 'utf8',
    shell: false
  })

const print = (result) => {
  if (result.stdout) process.stdout.write(result.stdout)
  if (result.stderr) process.stderr.write(result.stderr)
}

function fail(label, result, output = '') {
  const details = [result.error?.message, result.stdout, result.stderr].filter(Boolean).join('\n')
  const hints = []
  const location = details.match(/([^\s:]+\.mdx):(\d+):(\d+)/)
  const where = location ? `${location[1]} 第 ${location[2]} 行，第 ${location[3]} 列` : ''

  if (/Unicode escape sequence|Could not parse expression with acorn/i.test(details)) {
    hints.push('MDX 表达式存在非法字符或转义，检查花括号与反斜杠。')
  }
  if (/Expected a closing tag for|Unexpected closing tag/i.test(details)) {
    hints.push('MDX 组件标签未闭合或闭合顺序错误。')
  }
  if (/YAML|frontmatter|publishDate|description|invalid_type|Expected.*date|InvalidContentEntry/i.test(details)) {
    hints.push('Frontmatter 字段或类型不符合内容 schema。')
  }
  if (/slug 重复/.test(details)) hints.push('存在重复的文章 slug。')
  if (/旧链接/.test(details)) hints.push('旧链接格式错误或发生冲突。')

  console.error('\n==============================')
  console.error(`构建失败（步骤：${label}）`)
  console.error('==============================')
  if (where) console.error(`出错位置：${where}`)
  if (hints.length) hints.forEach((hint) => console.error(`- ${hint}`))
  else console.error('- 请查看上方第一条错误信息。')
  console.error('==============================\n')
  process.exit(typeof result.status === 'number' && result.status !== 0 ? result.status : 1)
}

// 图片变体是文章图片 srcset 的实际依赖，失败必须阻止构建。
const imageResult = run(['scripts/image-variants.mjs'])
print(imageResult)
if (imageResult.error || imageResult.status !== 0) {
  fail('图片变体生成', imageResult)
}

const steps = [
  ['astro-pure check', ['node_modules/astro-pure/scripts/index.js', 'check']],
  ['astro check', ['node_modules/astro/bin/astro.mjs', 'check']],
  ['astro build', ['node_modules/astro/bin/astro.mjs', 'build']]
]

for (const [label, args] of steps) {
  const result = run(args)
  print(result)
  if (result.error || result.status !== 0) fail(label, result)
}
