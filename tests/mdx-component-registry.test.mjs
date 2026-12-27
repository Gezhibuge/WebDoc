import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { expandFriendlySyntax } from '../src/plugins/friendly-syntax.mjs'

const read = (file) => readFile(new URL(file, import.meta.url), 'utf8')

test('MDX global component registry resolves to local theme or app components', async () => {
  const route = await read('../src/pages/[...id].astro')
  const componentMap = route.match(/const mdxComponents = \{([\s\S]*?)\n\}/)?.[1]
  assert.ok(componentMap, 'expected the global MDX component registry')
  const registered = [...componentMap.matchAll(/^\s*([A-Z][A-Za-z0-9]*)\s*,?\s*$/gm)].map((match) => match[1])
  assert.ok(registered.length > 0, 'expected registered MDX components')

  const advanced = await read('../packages/pure/components/advanced/index.ts')
  const user = await read('../packages/pure/components/user/index.ts')
  const localExports = advanced + '\n' + user
  const routeImports = route.split('const mdxComponents =')[0]

  for (const name of registered) {
    assert.ok(routeImports.includes(name), 'MDX component ' + name + ' must be imported before registration')
    if (name !== 'Download') {
      assert.ok(localExports.includes(name), 'MDX component ' + name + ' must be exported by the local theme')
    }
  }
})

test('friendly MDX block aliases expand to registered components', () => {
  const cases = [
    [':::提示\n内容\n:::', '<Aside'],
    [':::下载\ntitle: 文件\nhref: /files/demo.zip\n:::', '<Download'],
    [':::步骤\n第一步\n:::', '<Steps'],
    [':::折叠[更多]\n内容\n:::', '<Collapse'],
    [':::卡片[标题]\n内容\n:::', '<Card'],
    [':::剧透\n内容\n:::', '<Spoiler'],
    [':::标签页\n== 第一项\n内容\n:::', '<Tabs'],
    [':::时间线\n2026-01 | 事件\n:::', '<Timeline']
  ]
  for (const [source, expected] of cases) {
    assert.ok(expandFriendlySyntax(source).includes(expected), source + ' should expand to ' + expected)
  }
})
