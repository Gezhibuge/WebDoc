import { spawnSync } from 'node:child_process'
import path from 'node:path'

const run = (command, args) =>
  spawnSync(command, args, {
    cwd: process.cwd(),
    env: process.env,
    encoding: 'utf8',
    shell: false
  })

const print = (result) => {
  if (result.stdout) process.stdout.write(result.stdout)
  if (result.stderr) process.stderr.write(result.stderr)
}

// 1. 先按源图生成响应式变体，保证 srcset 指向的文件真实存在。
const variants = run(process.execPath, ['scripts/image-variants.mjs'])
print(variants)
if (variants.error || variants.status !== 0) {
  console.error('[build] 响应式图片生成失败，停止构建。')
  process.exit(variants.status || 1)
}

// 2. 依次执行主题检查、类型检查与静态构建。
//    直接用 node 调用各包的入口脚本，避免依赖 npm/pnpm 外壳与 .cmd shim。
const steps = [
  ['astro-pure check', ['node_modules/astro-pure/scripts/index.js', 'check']],
  ['astro check', ['node_modules/astro/bin/astro.mjs', 'check']],
  ['astro build', ['node_modules/astro/bin/astro.mjs', 'build']]
]

let output = ''

for (const [label, args] of steps) {
  const result = run(process.execPath, args)
  output += `${result.stdout ?? ''}${result.stderr ?? ''}`
  print(result)

  if (result.error || result.status !== 0) {
    const hints = []
    const location = output.match(/([^\s:]+\.mdx):(\d+):(\d+)/)
    const where = location ? `${location[1]} 第 ${location[2]} 行，第 ${location[3]} 列` : ''

    if (/Unicode escape sequence|Could not parse expression with acorn/i.test(output)) {
      hints.push(
        'MDX 表达式里有非法字符或转义。最常见的是 events={\\[ ... \\]}，应改成 events={[...]}。'
      )
    } else if (/Expected a closing tag for/i.test(output)) {
      hints.push('有组件标签没有闭合，检查对应的 <Aside>、<Tabs>、<Download> 等标签是否成对。')
    } else if (/Unexpected closing tag/i.test(output)) {
      hints.push('组件标签闭合顺序不对，检查是否多写或错写了结束标签。')
    } else if (/Could not parse|Unexpected token|Unexpected character/i.test(output)) {
      hints.push('MDX/JSX 语法无法解析，检查组件标签、花括号和表达式是否完整。')
    }

    if (
      /YAML|frontmatter|publishDate|description|invalid_type|Expected.*date|InvalidContentEntry|InvalidContentEntryDataError/i.test(
        output
      )
    ) {
      hints.push(
        'Frontmatter 字段不合法。检查 title、publishDate、description、slug、tags、draft、pin 的类型和格式。'
      )
    }

    if (/slug 重复/.test(output)) hints.push('有两篇文章使用了同一个 slug，修改其中一篇的自定义链接。')
    if (/旧链接/.test(output)) {
      hints.push('旧链接冲突或格式不对，检查“旧链接”字段是否与现有文章重复、是否含查询参数。')
    }

    console.error('\n==============================')
    console.error(`构建失败，中文诊断（步骤：${label}）`)
    console.error('==============================')
    if (where) console.error(`出错位置：${where}`)
    if (hints.length) hints.forEach((hint) => console.error(`- ${hint}`))
    else console.error('- 请查看上方第一条报错；如果仍然看不懂，把这条错误发给 DSH 继续排查。')
    console.error('提示：也可以先运行“检查格式”工作流，定位具体文件和行号。')
    console.error('==============================\n')

    process.exit(result.status || 1)
  }
}
