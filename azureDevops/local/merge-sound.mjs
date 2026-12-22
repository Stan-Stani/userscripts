/**
 * Plays a cash register when one of your PRs merges ("mergeSound" in the
 * companion's config.json). Polls Azure DevOps, so it works with no PR page open.
 */
import { execFile } from 'node:child_process'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

export const DEFAULT_SOUND = fileURLToPath(new URL('./kaching.m4a', import.meta.url))
const POLL_MS = 30_000
const TIMEOUT_MS = 10_000
// Each poll looks back past the last good one, in case ADO lists a merge late.
const OVERLAP_MS = 5 * 60_000
// `az` tokens last about an hour, and fetching one blocks the service briefly.
const AUTH_TTL_MS = 30 * 60_000

/**
 * The files "mergeSound" names, in playing order: true is the built-in sound, a
 * string is a path, and a list mixes them. Anything else is skipped; none is off.
 */
export const soundFiles = (setting) =>
  (Array.isArray(setting) ? setting : [setting])
    .map((s) => (s === true ? DEFAULT_SOUND : typeof s === 'string' ? s.replace(/^~(?=\/|$)/, homedir()) : ''))
    .filter(Boolean)

const afplay = (file) => promisify(execFile)('/usr/bin/afplay', [file])

/** Plays the files one after another. One that won't play doesn't stop the rest. */
export const playInOrder = async (files, play = afplay) => {
  for (const file of files) {
    try {
      await play(file)
    } catch (e) {
      process.stderr.write(`merge sound: ${e.message}\n`)
    }
  }
}

/**
 * A function that resolves to the PRs merged since its last successful call. The
 * first success only notes what's already merged, so a restart stays silent.
 * `list(sinceMs)` returns the PRs merged since then.
 */
export const mergeWatcher = (list, now = Date.now) => {
  const seen = new Set()
  let last = null
  return async () => {
    const at = now()
    const prs = await list((last ?? at) - OVERLAP_MS)
    const fresh = prs.filter((pr) => !seen.has(pr.pullRequestId))
    for (const pr of fresh) seen.add(pr.pullRequestId)
    const first = last === null
    last = at
    return first ? [] : fresh
  }
}

export const startMergeSound = ({ setting, org, project, getAuthHeader }) => {
  const files = soundFiles(setting)
  if (!files.length || !org || !project) return

  let auth = { header: null, at: 0 }
  const get = async (url) => {
    if (!auth.header || Date.now() - auth.at > AUTH_TTL_MS) auth = { header: getAuthHeader(), at: Date.now() }
    if (!auth.header) throw new Error('no Azure DevOps sign-in')
    const res = await fetch(url, {
      headers: { Authorization: auth.header, Accept: 'application/json' },
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    // 203 and redirects are ADO's sign-in page: the credentials were refused.
    if (res.status !== 200) {
      auth.header = null
      throw new Error(`Azure DevOps answered ${res.status}`)
    }
    return res.json()
  }

  const base = `https://dev.azure.com/${encodeURIComponent(org)}`
  let me = null
  const check = mergeWatcher(async (since) => {
    me ??= (await get(`${base}/_apis/connectionData`)).authenticatedUser.id
    const query = new URLSearchParams({
      'searchCriteria.creatorId': me,
      'searchCriteria.status': 'completed',
      'searchCriteria.queryTimeRangeType': 'closed',
      'searchCriteria.minTime': new Date(since).toISOString(),
      'api-version': '7.1',
    })
    return (await get(`${base}/${encodeURIComponent(project)}/_apis/git/pullrequests?${query}`)).value
  })

  let lastError = ''
  const tick = async () => {
    try {
      const merged = await check()
      lastError = ''
      if (!merged.length) return
      process.stdout.write(`merged: ${merged.map((pr) => `!${pr.pullRequestId}`).join(', ')}\n`)
      await playInOrder(files)
    } catch (e) {
      // Once per outage, not every 30 s while offline.
      if (e.message !== lastError) process.stderr.write(`merge sound: ${e.message}\n`)
      lastError = e.message
    }
  }
  const loop = () => tick().finally(() => setTimeout(loop, POLL_MS))
  loop()
}
