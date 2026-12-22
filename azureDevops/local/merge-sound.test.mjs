import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { test } from 'node:test'
import { DEFAULT_SOUND, mergeWatcher, playInOrder, soundFiles } from './merge-sound.mjs'

const pr = (pullRequestId) => ({ pullRequestId })

test('silent on the first check, then reports each merge once', async () => {
  let merged = [pr(1)]
  const check = mergeWatcher(async () => merged)
  assert.deepEqual(await check(), [])
  assert.deepEqual(await check(), [])
  merged = [pr(1), pr(2), pr(3)]
  assert.deepEqual(await check(), [pr(2), pr(3)])
  assert.deepEqual(await check(), [])
})

test('a failed check loses nothing: the next one covers the gap', async () => {
  let clock = 1_000_000_000
  let fail = false
  const asked = []
  const check = mergeWatcher(async (since) => {
    asked.push(since)
    if (fail) throw new Error('offline')
    return asked.length > 2 ? [pr(7)] : []
  }, () => clock)
  await check()
  fail = true
  clock += 3_600_000
  await assert.rejects(check())
  fail = false
  clock += 3_600_000
  assert.deepEqual(await check(), [pr(7)])
  assert.equal(asked[2], asked[0], 'looks back to the last good check')
})

test('a failed first check still leaves the next one silent', async () => {
  let fail = true
  const check = mergeWatcher(async () => {
    if (fail) throw new Error('offline')
    return [pr(1)]
  })
  await assert.rejects(check())
  fail = false
  assert.deepEqual(await check(), [])
})

test('sounds play one at a time, in order, past one that fails', async () => {
  const log = []
  await playInOrder(['a', 'bad', 'b'], async (file) => {
    log.push(`${file} starts`)
    await new Promise((r) => setTimeout(r, 5))
    if (file === 'bad') throw new Error('test: unplayable file')
    log.push(`${file} ends`)
  })
  assert.deepEqual(log, ['a starts', 'a ends', 'bad starts', 'b starts', 'b ends'])
})

test('mergeSound setting: off by default, true, a path, or a list', () => {
  for (const off of [undefined, false, '', 1, []]) assert.deepEqual(soundFiles(off), [])
  assert.deepEqual(soundFiles(true), [DEFAULT_SOUND])
  assert.deepEqual(soundFiles('~/x.mp3'), [`${homedir()}/x.mp3`])
  assert.deepEqual(soundFiles(['~/x.mp3', true]), [`${homedir()}/x.mp3`, DEFAULT_SOUND])
  assert.ok(existsSync(DEFAULT_SOUND))
})
