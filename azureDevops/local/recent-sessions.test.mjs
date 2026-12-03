import assert from 'node:assert/strict'
import { test } from 'node:test'
import { jobState, lastAssistantText, lastTimelineReply, mentionedPrs, namedPrs, spokenText } from './recent-sessions.mjs'

const wanted = new Set(['12566', '12584'])

test('mentions: URL, "PR n", "!n"; only wanted ids', () => {
  assert.deepEqual([...mentionedPrs('see _git/steffes/pullrequest/12566 and PR 99', wanted)], ['12566'])
  assert.deepEqual([...mentionedPrs('PR #12584, !12566', wanted)].sort(), ['12566', '12584'])
  assert.deepEqual([...mentionedPrs('commit 12566abc, issue 12584', wanted)], [])
})

test('names carry the bare number', () => {
  assert.deepEqual([...namedPrs('pr 12566 admin show missing record', wanted)], ['12566'])
  assert.deepEqual([...namedPrs('build 125660', wanted)], [])
})

test('only typed prompts and reply text count', () => {
  assert.equal(spokenText({ type: 'user', message: { content: 'PR 12566 please' } }), 'PR 12566 please')
  assert.equal(spokenText({ type: 'user', isMeta: true, message: { content: 'PR 12566' } }), '')
  assert.equal(spokenText({ type: 'user', isCompactSummary: true, message: { content: 'PR 12566' } }), '')
  assert.equal(spokenText({ type: 'user', message: { content: [{ type: 'tool_result', content: 'PR 12566' }] } }), '')
  assert.equal(spokenText({ type: 'assistant', message: { content: [{ type: 'tool_use', input: { x: 'PR 12566' } }, { type: 'text', text: 'done' }] } }), 'done')
})

test('job state: blocked wins, stale working is done', () => {
  const now = Date.parse('2026-12-03T12:00:00Z')
  const at = (min) => new Date(now - min * 60000).toISOString()
  assert.equal(jobState({ state: 'blocked', updatedAt: at(300) }, now), 'blocked')
  assert.equal(jobState({ state: 'working', updatedAt: at(20) }, now), 'working')
  assert.equal(jobState({ state: 'working', updatedAt: at(45) }, now), 'done')
  assert.equal(jobState({ state: 'done', updatedAt: at(1) }, now), 'done')
  assert.equal(jobState({ state: 'failed', updatedAt: at(5) }, now), 'failed')
})

test('last replies', () => {
  const timeline = ['{"state":"done","text":"first"}', '{"state":"working","text":""}', '{"state":"done","text":"second"}', '{"cut'].join('\n')
  assert.equal(lastTimelineReply(timeline), 'second')
  const tail = ['l","type":"assistant"}', '{"type":"assistant","message":{"content":[{"type":"text","text":"answer"}]}}',
    '{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Bash"}]}}'].join('\n')
  assert.equal(lastAssistantText(tail), 'answer')
})

test('VS Code transcripts are told apart', async () => {
  const { mkdtempSync, writeFileSync } = await import('node:fs')
  const { join } = await import('node:path')
  const { tmpdir } = await import('node:os')
  const { isVsCodeTranscript } = await import('./recent-sessions.mjs')
  const dir = mkdtempSync(join(tmpdir(), 'rs-'))
  writeFileSync(join(dir, 'v.jsonl'), '{"type":"user","entrypoint":"claude-vscode"}\n')
  writeFileSync(join(dir, 't.jsonl'), '{"type":"user","entrypoint":"cli"}\n')
  assert.equal(isVsCodeTranscript(join(dir, 'v.jsonl')), true)
  assert.equal(isVsCodeTranscript(join(dir, 't.jsonl')), false)
  assert.equal(isVsCodeTranscript(join(dir, 'missing.jsonl')), false)
})
