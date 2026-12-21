// @vitest-environment node
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { RECEIVABLE_SOURCES, isReceivableSource } from '../src/utils/sharedFileRepository'

test('isReceivableSource accepts the converter, the audio cutter and the homepage', () => {
  assert.deepEqual(RECEIVABLE_SOURCES, ['audiokonverter', 'audio-cutter', 'startseite'])
  assert.equal(isReceivableSource('audiokonverter'), true)
  assert.equal(isReceivableSource('audio-cutter'), true)
  assert.equal(isReceivableSource('startseite'), true)
})

test('isReceivableSource rejects unknown, missing and non-string sources', () => {
  assert.equal(isReceivableSource('equalizer'), false)
  assert.equal(isReceivableSource(undefined), false)
  assert.equal(isReceivableSource(['audio-cutter']), false)
})
