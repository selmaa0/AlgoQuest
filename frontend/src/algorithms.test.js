import test from 'node:test'
import assert from 'node:assert/strict'
import { bubbleFrames, bfsFrames } from './algorithms.js'

test('bubble sort preserves values and ends in sorted order', () => {
  const frames = bubbleFrames([5, 2, 4, 1, 3])
  assert.deepEqual(frames.at(-1).bars.map(bar => bar.value), [1, 2, 3, 4, 5])
  assert.deepEqual(frames[0].bars.map(bar => bar.value), [5, 2, 4, 1, 3])
  assert.equal(frames.at(-1).sorted.length, 5)
})

test('breadth-first traversal visits each node once in level order', () => {
  const frames = bfsFrames()
  assert.deepEqual(frames.at(-1).visited, ['A', 'B', 'C', 'D', 'E', 'F'])
  assert.deepEqual(frames.at(-1).queue, [])
  assert.deepEqual(frames[0].queue, ['A'])
})
