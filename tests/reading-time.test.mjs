import assert from 'node:assert/strict'
import test from 'node:test'
import getReadingTime from '../packages/pure/utils/reading-time.ts'

test('reading time counts supplementary-plane CJK characters as individual characters', () => {
  const result = getReadingTime('𠀀𠀁', 200)
  assert.equal(result.words, 2)
  assert.equal(result.minutes, 2 / 200)
})

test('reading time keeps mixed CJK, Latin words, whitespace, and punctuation behavior', () => {
  const result = getReadingTime('你好，world wide web！', 200)
  assert.equal(result.words, 5)
})

test('reading time rejects invalid reading speeds instead of returning Infinity or NaN', () => {
  for (const speed of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => getReadingTime('hello', speed), RangeError)
  }
})

test('reading time handles empty content without inventing a reading duration', () => {
  const result = getReadingTime('', 200)
  assert.deepEqual(result, { text: '0 min', minutes: 0, time: 0, words: 0 })
})
