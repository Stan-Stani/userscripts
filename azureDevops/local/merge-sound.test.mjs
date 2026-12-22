import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { test } from 'node:test'
import { DEFAULT_SOUND, mergeWatcher, soundFile } from './merge-sound.mjs'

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

test('mergeSound setting: off by default, true, or a path', () => {
  for (const off of [undefined, false, '', 1]) assert.equal(soundFile(off), null)
  assert.equal(soundFile(true), DEFAULT_SOUND)
  assert.equal(soundFile('~/x.mp3'), `${homedir()}/x.mp3`)
  assert.ok(existsSync(DEFAULT_SOUND))
})
