// Which folder a new Claude Code session on a PR should open in, in VS Code
// (ado-companion's POST /pr-sessions/vscode). VS Code's Claude Code extension
// files a session under the folder of the window it runs in, so a session started
// in whatever window was used last lands under the wrong folder.
//
// The pick: a worktree of the repo that has the PR's branch checked out, else the
// repo checkout Claude Code was used in most recently. Checkouts are found from the
// folders sessions ran in (each transcript records its cwd), newest first.
import { closeSync, existsSync, openSync, readSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const MAX_FOLDERS = 40

// The folder a session ran in, from its transcript's first entries; '' if none.
export function transcriptCwd(file) {
  const fd = openSync(file, 'r')
  try {
    const buf = Buffer.alloc(64 * 1024)
    const text = buf.toString('utf8', 0, readSync(fd, buf, 0, buf.length, 0))
    for (const line of text.split('\n')) {
      try {
        const cwd = JSON.parse(line).cwd
        if (typeof cwd === 'string' && cwd.startsWith('/')) return cwd
      } catch {
        /* the last line is usually cut off */
      }
    }
    return ''
  } finally {
    closeSync(fd)
  }
}

// The folders sessions ran in since `since`, newest first. One project directory
// holds one folder's sessions, so its newest transcript is enough.
export function recentSessionFolders(since) {
  const newest = []
  for (const profile of readdirSync(homedir()).filter((d) => /^\.claude(-|$)/.test(d))) {
    const projects = join(homedir(), profile, 'projects')
    if (!existsSync(projects)) continue
    for (const project of readdirSync(projects)) {
      let best = null
      try {
        for (const name of readdirSync(join(projects, project))) {
          if (!name.endsWith('.jsonl')) continue
          const file = join(projects, project, name)
          const mtime = statSync(file).mtimeMs
          if (mtime >= since && (!best || mtime > best.mtime)) best = { file, mtime }
        }
      } catch {
        continue
      }
      if (best) newest.push(best)
    }
  }
  newest.sort((a, b) => b.mtime - a.mtime)
  const folders = []
  for (const { file } of newest) {
    let cwd = ''
    try {
      cwd = transcriptCwd(file)
    } catch {
      /* gone */
    }
    if (cwd && !folders.includes(cwd) && existsSync(cwd)) folders.push(cwd)
    if (folders.length >= MAX_FOLDERS) break
  }
  return folders
}

// "steffes" from an Azure DevOps (or any) remote URL, https or ssh; lower case.
export function remoteRepo(url) {
  const last = url.trim().replace(/\/+$/, '').split(/[/:]/).pop() || ''
  try {
    return decodeURIComponent(last).replace(/\.git$/, '').toLowerCase()
  } catch {
    return last.replace(/\.git$/, '').toLowerCase()
  }
}

// The worktree on `branch` in `git worktree list --porcelain` output; '' if none.
export function worktreeOn(porcelain, branch) {
  for (const block of porcelain.split(/\n\s*\n/)) {
    const path = /^worktree (.+)$/m.exec(block)?.[1]
    if (path && block.split('\n').includes(`branch refs/heads/${branch}`)) return path
  }
  return ''
}

// `folders` newest first; `git(cwd, args)` resolves to git's stdout. '' if no
// folder is a checkout of `repo`.
export async function prFolder({ repo, branch, folders, git }) {
  const checkouts = []
  for (const cwd of folders) {
    try {
      if (remoteRepo(await git(cwd, ['remote', 'get-url', 'origin'])) === repo.toLowerCase()) checkouts.push(cwd)
    } catch {
      /* not a git checkout */
    }
  }
  if (branch) {
    const asked = new Set()
    for (const cwd of checkouts) {
      try {
        const common = (await git(cwd, ['rev-parse', '--git-common-dir'])).trim()
        const key = common.startsWith('/') ? common : join(cwd, common)
        if (asked.has(key)) continue
        asked.add(key)
        const path = worktreeOn(await git(cwd, ['worktree', 'list', '--porcelain']), branch)
        if (path && existsSync(path)) return path
      } catch {
        /* skip it */
      }
    }
  }
  return checkouts[0] || ''
}
