import assert from 'node:assert/strict'
import test from 'node:test'
import { expandFriendlySyntax } from '../src/plugins/friendly-syntax.mjs'

test('friendly syntax ignores directive-like text inside fenced code blocks', () => {
  const source = ['```md', ':::提示', '这是代码示例', ':::', '```', '', ':::提示', '真实提示', ':::'].join('\n')
  const result = expandFriendlySyntax(source)
  assert.match(result, /```md\n:::提示\n这是代码示例\n:::\n```/)
  assert.match(result, /<Aside type="tip">/)
  assert.match(result, /真实提示/)
})

test('friendly syntax expands nested blocks from the inside out', () => {
  const source = [':::卡片[外层]', '卡片正文', ':::提示', '内层提示', ':::', ':::'].join('\n')
  const result = expandFriendlySyntax(source)
  assert.match(result, /<Card heading=/)
  assert.match(result, /<Aside type="tip">/)
  assert.match(result, /内层提示/)
})

test('unknown directive names are preserved as authored text', () => {
  const source = ':::自定义语法\n内容\n:::'
  assert.equal(expandFriendlySyntax(source), source)
})

test('an unclosed friendly block is preserved instead of dropping its content', () => {
  const source = ':::提示\n尚未写完的内容'
  assert.equal(expandFriendlySyntax(source), source)
})

test('friendly syntax normalizes CRLF before expansion', () => {
  const source = ':::提示\r\n正文\r\n:::'
  const result = expandFriendlySyntax(source)
  assert.match(result, /<Aside type="tip">/)
  assert.doesNotMatch(result, /\r/)
})

test('directive-like inline text is not treated as a block opener', () => {
  const source = '行内文字 :::提示 并非独立指令'
  assert.equal(expandFriendlySyntax(source), source)
})
