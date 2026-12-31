# Userscripts

## Azure DevOps Toolbox — `azureDevops/azureDevops.user.js`

One script for the whole team. Install it once in Tampermonkey/Violentmonkey and
it auto-updates from this repo. It bundles twelve features, each isolated so a
failure in one can't break the others:

1. **PR File Path Tools** — copy buttons + full-path tooltips on PR file headers,
   with line numbers for comment-anchored paths and configurable strip-prefixes.
2. **Branch Name from Work Item** — copy a ready-to-use branch name
   (e.g. `bug/14826-some-title`) from board cards and work items.
3. **PR Hotkeys** — keyboard shortcuts for the comment views and copying the
   source branch (Windows + macOS bindings).
4. **PR Dashboard Filters** — hide drafts, auto-complete PRs, and PRs with
   conflicts from My pull requests, and group a change's backend PR under its
   frontend PR.
5. **Open PR in VS Code** — button beside the source branch (or Alt+click the
   branch name) that opens the PR in the AzDO Pull Requests (Multi-Project) VS
   Code extension.
6. **Work Item Hotkeys** — `Ctrl`/`Cmd` + `Enter` saves the discussion comment
   you're editing, matching the PR comment editor.
7. **Work Item Modal** — work items in a PR's side panel open in an on-page
   modal instead of navigating away.
8. **Work on in Claude** — hand a work item to a launcher on your machine.
9. **PR Dashboard Commenters** — who left new comments, with hover previews.
10. **PR Claude Sessions** — the PR's claude.ai session links, plus a
    launcher that resumes its local Claude Code sessions.
11. **Send to Claude Code** — a button on each PR comment thread that hands it
    to a local Claude Code session.
12. **PR Review Clock** — opt-in timer for your time reviewing a PR; counts
    only active time and logs it when you vote.

![Copy button on a PR file header](azureDevops/docs/file-path-copy.png)

**→ See [`azureDevops/README.md`](azureDevops/README.md) for install steps,
screenshots, the full hotkey table, and upgrade notes.**

## Save AI coding quote — `aiCodingQuotes/aiCodingQuotes.user.js`

Personal script: tap the **❝** button on any Reddit, YouTube or Hacker News
comment, or beside the title on a Reddit or Hacker News post's own page, and confirm.
Or select text anywhere and press **Alt+Shift+Q** (also
"Save selected quote" in the userscript manager's menu). It reads the comment, the ancestors shown on the
page and the post or video (with a Reddit post's images), and files them into the private `ai-coding-quotes`
repo through a key-protected endpoint. The key is asked for on first use and
kept in the manager's storage, never in this repo.
