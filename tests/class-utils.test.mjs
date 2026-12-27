import assert from 'node:assert/strict'
import test from 'node:test'
import { clsx } from '../packages/pure/utils/clsx.ts'
import { cn, simpleMerge } from '../packages/pure/utils/class-merge.ts'

test('clsx combines strings, numbers, nested arrays, and conditional dictionaries', () => {
  assert.equal(clsx('base', 2, ['nested', [false, 'deep']], { active: true, hidden: false }), 'base 2 nested deep active')
})

test('clsx only includes own enumerable dictionary keys', () => {
  const inherited = { inherited: true }
  const dictionary = Object.assign(Object.create(inherited), { own: true })
  assert.equal(clsx(dictionary), 'own')
})

test('simpleMerge collapses repeated whitespace and removes exact duplicates in order', () => {
  assert.equal(simpleMerge('  px-2   text-sm ', 'text-sm', '\npx-4\tfont-bold'), 'px-2 text-sm px-4 font-bold')
})

test('cn composes conditional classes and deduplicates exact tokens', () => {
  assert.equal(cn('base px-2', false, ['active', { hidden: false, shown: true }], 'base'), 'base px-2 active shown')
})

test('class merging does not silently resolve conflicting utility classes', () => {
  assert.equal(cn('px-2', 'px-4'), 'px-2 px-4')
})
