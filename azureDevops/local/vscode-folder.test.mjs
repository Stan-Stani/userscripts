import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { prFolder, remoteRepo, worktreeOn } from './vscode-folder.mjs'

test('repo name from https and ssh remotes', () => {
  assert.equal(remoteRepo('https://org@dev.azure.com/org/Core%20API/_git/steffes\n'), 'steffes')
  assert.equal(remoteRepo('git@ssh.dev.azure.com:v3/org/Core API/Steffes-Website'), 'steffes-website')
  assert.equal(remoteRepo('git@github.com:someone/userscripts.git'), 'userscripts')
})

test('worktree on a branch', () => {
  const list = 'worktree /a\nHEAD 1\nbranch refs/heads/main\n\nworktree /b\nHEAD 2\nbranch refs/heads/stan/x\n\nworktree /c\nHEAD 3\ndetached\n'
  assert.equal(worktreeOn(list, 'stan/x'), '/b')
  assert.equal(worktreeOn(list, 'stan'), '')
})

test('branch worktree first, else newest checkout of the repo', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'vf-'))
  const [other, older, newer] = ['other', 'older', 'newer'].map((n) => join(dir, n))
  const remotes = { [other]: 'https://x/_git/coreapi', [older]: 'https://x/_git/steffes', [newer]: 'https://x/_git/steffes' }
  const git = async (cwd, args) => {
    if (args[0] === 'remote') {
      if (!remotes[cwd]) throw new Error('not a repo')
      return remotes[cwd]
    }
    if (args[0] === 'rev-parse') return `${older}/.git`
    return `worktree ${older}\nbranch refs/heads/main\n\nworktree ${dir}\nbranch refs/heads/feat/y\n`
  }
  const folders = [join(dir, 'none'), other, newer, older]
  assert.equal(await prFolder({ repo: 'Steffes', branch: 'feat/y', folders, git }), dir)
  assert.equal(await prFolder({ repo: 'steffes', branch: 'gone', folders, git }), newer)
  assert.equal(await prFolder({ repo: 'steffes', branch: '', folders, git }), newer)
  assert.equal(await prFolder({ repo: 'nope', branch: '', folders, git }), '')
})
