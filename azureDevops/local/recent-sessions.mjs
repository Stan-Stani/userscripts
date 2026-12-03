// The PR list's Claude chips (ado-companion's GET /pr-sessions/recent): which
// PRs this Mac's Claude Code sessions worked on in the last day, and what each
// session is doing now.
//
// A session counts for a PR when its name or first request says the number, or,
// within the window, a prompt you typed mentions it (its URL, "PR 123", "!123"),
// or Claude's reply text does at least twice: one passing mention, as in a list
// of related PRs, doesn't make it a session on that PR. Tool calls and their
// output never count.
//
// Background sessions (`claude agents`) keep <profile>/jobs/<id>/state.json,
// which says whether one is working, blocked on you, done or failed, what it's
// doing in one line, and what it made; timeline.jsonl holds each turn's reply.
// Other sessions (a terminal, VS Code's extension) have only their transcript:
// their last reply and its time, and "working" while it's still being written.
// Whether one waits on you can't be told from it: a tool call waiting for your
// OK looks the same as one still running.
import { closeSync, existsSync, openSync, readFileSync, readSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'

export const WINDOW_MS = 24 * 3600 * 1000
// A background session marked working that hasn't reported for this long has
// most likely stopped without saying so. (It reports each step, so a long test
// run is the usual quiet stretch.)
const STALE_WORKING_MS = 30 * 60 * 1000
// A session without a state file whose transcript grew this recently is mid-turn.
const TERMINAL_WORKING_MS = 90 * 1000
const MAX_REPLY = 4000
const MAX_LINKS = 4
// Same default as cc-pr: Claude Bridge's own sessions ("Teams: …") and sessions about it.
const EXCLUDE_TITLE = /^(Teams: |claude bridge)/i

const mentionRe = () => /pull ?requests?\/(\d{1,9})\b|\bPR[ #!]*(\d{1,9})\b|(?:^|[^\w&])!(\d{1,9})\b/gi

// The text of a transcript line that counts as a mention: Claude's reply text or
// a prompt you typed. Never injected context, summaries or tool traffic.
export function spokenText(entry) {
  if (!entry || entry.isMeta || entry.isCompactSummary || entry.isSidechain) return ''
  const content = entry.message?.content
  if (entry.type === 'assistant') {
    return Array.isArray(content) ? content.filter((c) => c?.type === 'text').map((c) => c.text || '').join(' ') : ''
  }
  if (entry.type === 'user') {
    if (typeof content === 'string') return content
    return Array.isArray(content) ? content.filter((c) => c?.type === 'text').map((c) => c.text || '').join(' ') : ''
  }
  return ''
}

// The wanted PR ids a text mentions.
export function mentionedPrs(text, wanted) {
  const found = new Set()
  for (const m of String(text).matchAll(mentionRe())) {
    const id = m[1] || m[2] || m[3]
    if (wanted.has(id)) found.add(id)
  }
  return found
}

// The wanted PR ids a session's name carries as a bare number ("pr 12566 …", "retest-12566").
export function namedPrs(name, wanted) {
  const found = new Set()
  for (const m of String(name || '').matchAll(/(?<!\d)(\d{3,9})(?!\d)/g)) if (wanted.has(m[1])) found.add(m[1])
  return found
}

// working | blocked | done | failed, for a background session's state.json.
// (`claude agents` calls a session "busy" while it only has a monitor or loop
// waiting, so its status says nothing about a turn in progress.)
export function jobState(state, now) {
  const at = Date.parse(state.updatedAt) || 0
  if (state.state === 'blocked') return 'blocked'
  if ((state.state === 'working' || state.state === 'running') && now - at < STALE_WORKING_MS) return 'working'
  if (state.state === 'failed') return 'failed'
  return 'done'
}

// The newest non-empty reply in a job's timeline.jsonl.
export function lastTimelineReply(text) {
  const lines = String(text).split('\n')
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i]) continue
    try {
      const entry = JSON.parse(lines[i])
      if (typeof entry.text === 'string' && entry.text.trim()) return entry.text.trim()
    } catch {
      /* a line cut short by a write in progress */
    }
  }
  return ''
}

// Claude's newest reply text in the tail of a transcript.
export function lastAssistantText(text) {
  const lines = String(text).split('\n')
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].includes('"assistant"')) continue
    try {
      const entry = JSON.parse(lines[i])
      if (entry.type !== 'assistant' || entry.isSidechain) continue
      const said = spokenText(entry).trim()
      if (said) return said
    } catch {
      /* the first line of a tail is usually partial */
    }
  }
  return ''
}

// Whether VS Code's Claude Code extension wrote this transcript (it tags every entry).
export function isVsCodeTranscript(file) {
  try {
    return readTail(file, 64 * 1024).includes('"entrypoint":"claude-vscode"')
  } catch {
    return false
  }
}

function readTail(file, bytes) {
  const fd = openSync(file, 'r')
  try {
    const size = statSync(file).size
    const start = Math.max(0, size - bytes)
    const buf = Buffer.alloc(size - start)
    readSync(fd, buf, 0, buf.length, start)
    return buf.toString('utf8')
  } finally {
    closeSync(fd)
  }
}

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

const profiles = () =>
  readdirSync(homedir()).filter((d) => /^\.claude(-|$)/.test(d)).map((d) => join(homedir(), d))

// Every transcript (not subagents') touched since `since`.
function recentTranscripts(since) {
  const files = []
  for (const profile of profiles()) {
    const projects = join(profile, 'projects')
    if (!existsSync(projects)) continue
    for (const project of readdirSync(projects)) {
      const dir = join(projects, project)
      let names
      try {
        names = readdirSync(dir)
      } catch {
        continue
      }
      for (const name of names) {
        if (!name.endsWith('.jsonl')) continue
        const file = join(dir, name)
        try {
          const mtime = statSync(file).mtimeMs
          if (mtime >= since) files.push({ file, id: basename(name, '.jsonl'), mtime })
        } catch {
          /* gone */
        }
      }
    }
  }
  return files
}

// Background jobs active since `since`, or still marked working or blocked.
function recentJobs(since) {
  const jobs = []
  for (const profile of profiles()) {
    const root = join(profile, 'jobs')
    if (!existsSync(root)) continue
    for (const short of readdirSync(root)) {
      const state = readJson(join(root, short, 'state.json'))
      if (!state?.sessionId) continue
      const at = Date.parse(state.updatedAt) || 0
      if (at < since && state.state !== 'working' && state.state !== 'blocked') continue
      jobs.push({ dir: join(root, short), short, state, at })
    }
  }
  return jobs
}

const links = (children) =>
  (Array.isArray(children) ? children : [])
    .filter((c) => typeof c?.href === 'string' && /^https:\/\//.test(c.href))
    .slice(-MAX_LINKS)
    .map((c) => ({ title: String(c.title || c.id || c.href).slice(0, 80), href: c.href }))

const RANK = { blocked: 0, working: 1 }
const MIN_REPLY_MENTIONS = 2

// { "<pr id>": [session, …] } for the PRs in `prs` with a session in the window,
// most urgent first. `grep(re, files)` returns rg's "file:line" matches;
// `live` maps session ids to their `claude agents` status.
export async function recentSessions({ prs, grep, live, now = Date.now() }) {
  const wanted = new Set(prs)
  const since = now - WINDOW_MS
  const transcripts = recentTranscripts(since)
  const jobs = recentJobs(since)
  const jobBySession = new Map(jobs.map((j) => [j.state.sessionId, j]))
  // A restarted job carries on in a new transcript; its first one is named after the job.
  const jobByShort = new Map(jobs.map((j) => [j.short, j]))
  const jobOf = (id) => jobBySession.get(id) || jobByShort.get(id.slice(0, 8)) || null

  const tally = new Map() // session key → Map of PR id → { named, typed, replies }
  const add = (key, ids, field) => {
    if (!tally.has(key)) tally.set(key, new Map())
    const prsOf = tally.get(key)
    for (const id of ids) {
      if (!prsOf.has(id)) prsOf.set(id, { named: 0, typed: 0, replies: 0 })
      prsOf.get(id)[field]++
    }
  }
  const keyOf = (t) => {
    const job = jobOf(t.id)
    return job ? `job:${job.dir}` : `file:${t.file}`
  }

  if (transcripts.length && wanted.size) {
    const byFile = new Map(transcripts.map((t) => [t.file, t]))
    for (const line of await grep(transcripts.map((t) => t.file))) {
      const cut = line.indexOf('.jsonl:')
      if (cut < 0) continue
      const t = byFile.get(line.slice(0, cut + 6))
      if (!t) continue
      let entry
      try {
        entry = JSON.parse(line.slice(cut + 7))
      } catch {
        continue
      }
      if ((Date.parse(entry.timestamp) || 0) < since) continue
      add(keyOf(t), mentionedPrs(spokenText(entry), wanted), entry.type === 'user' ? 'typed' : 'replies')
    }
  }
  for (const j of jobs) {
    add(`job:${j.dir}`, namedPrs(j.state.name, wanted), 'named')
    add(`job:${j.dir}`, mentionedPrs(j.state.intent, wanted), 'named')
  }
  const hits = new Map()
  for (const [key, prsOf] of tally) {
    const ids = [...prsOf].filter(([, n]) => n.named || n.typed || n.replies >= MIN_REPLY_MENTIONS).map(([id]) => id)
    if (ids.length) hits.set(key, ids)
  }

  const out = {}
  for (const [key, ids] of hits) {
    let session
    if (key.startsWith('job:')) {
      const j = jobs.find((x) => `job:${x.dir}` === key)
      if (!j || EXCLUDE_TITLE.test(j.state.name || '')) continue
      let reply = ''
      try {
        reply = lastTimelineReply(readTail(join(j.dir, 'timeline.jsonl'), 256 * 1024))
      } catch {
        /* no timeline yet */
      }
      session = {
        id: j.state.sessionId,
        job: j.short,
        kind: 'background',
        title: String(j.state.name || '').slice(0, 120),
        state: jobState(j.state, now),
        detail: String(j.state.detail || '').slice(0, 300),
        at: j.at,
        tokens: Number.isFinite(j.state.tokens) ? j.state.tokens : null,
        links: links(j.state.children),
        reply: reply.slice(0, MAX_REPLY),
      }
    } else {
      const t = transcripts.find((x) => `file:${x.file}` === key)
      if (!t) continue
      let tail = ''
      try {
        tail = readTail(t.file, 2 * 1024 * 1024)
      } catch {
        continue
      }
      const title = titleOf(t.file)
      if (EXCLUDE_TITLE.test(title)) continue
      session = {
        id: t.id,
        job: null,
        kind: tail.includes('"entrypoint":"claude-vscode"') ? 'vscode' : live[t.id] === 'interactive' ? 'interactive' : '',
        title: title.slice(0, 120),
        state: now - t.mtime < TERMINAL_WORKING_MS ? 'working' : 'done',
        detail: '',
        at: t.mtime,
        tokens: null,
        links: [],
        reply: lastAssistantText(tail).slice(0, MAX_REPLY),
      }
    }
    for (const id of ids) (out[id] ||= []).push(session)
  }
  for (const list of Object.values(out)) list.sort((a, b) => (RANK[a.state] ?? 2) - (RANK[b.state] ?? 2) || b.at - a.at)
  return out
}

// The name `claude agents` shows: the agent name, else a /rename title, else the auto title.
function titleOf(file) {
  let agent = ''
  let custom = ''
  let auto = ''
  try {
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      if (!line.includes('-name"') && !line.includes('-title"')) continue
      try {
        const e = JSON.parse(line)
        if (e.type === 'agent-name' && e.agentName) agent = e.agentName
        else if (e.type === 'custom-title' && e.customTitle) custom = e.customTitle
        else if (e.type === 'ai-title' && e.aiTitle) auto = e.aiTitle
      } catch {
        /* not JSON */
      }
    }
  } catch {
    /* unreadable */
  }
  return (agent || custom || auto).replace(/\s+/g, ' ').trim()
}

// rg's pattern for the PR mentions spokenText filters: any of the wanted ids.
export const grepPattern = (prs) => {
  const ids = prs.join('|')
  return `pull ?requests?/(${ids})\\b|\\bPR[ #!]*(${ids})\\b|!(${ids})\\b`
}
