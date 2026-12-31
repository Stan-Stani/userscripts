# Azure DevOps Toolbox

A single userscript for the whole team that adds quality-of-life helpers to
Azure DevOps pull requests and work items. Install once; it auto-updates from
this repo.

It bundles twelve features, each isolated so a failure in one can't break the
others.

> The screenshots below use placeholder data — paths, work items, and branch
> names are fictional.

## Install

1. Install a userscript manager: [Tampermonkey](https://www.tampermonkey.net/)
   or [Violentmonkey](https://violentmonkey.github.io/).
2. Open the raw script to trigger an install prompt:
   [`azureDevops.user.js`](https://raw.githubusercontent.com/Stan-Stani/userscripts/main/azureDevops/azureDevops.user.js)
3. Confirm the install. New versions roll out automatically via the script's
   `@updateURL` — no need to reinstall.

Works on `dev.azure.com` and legacy `*.visualstudio.com` hosts.

Features 10–12 do more with an optional local service on your Mac,
[`ado-companion`](local/) (macOS; set up with `local/install.sh`).

---

## 1. PR File Path Tools

Adds copy-to-clipboard buttons and full-path tooltips to file headers — on both
the **Overview** comment threads and the **Files** tab.

![Copy button on a PR file header](docs/file-path-copy.png)

- **Click** the copy button — copies the path, with any configured prefix stripped.
- **Shift + click** — copies the full, untrimmed path.
- For a comment anchored to a specific line, the copied path includes the line
  number in editor/grep style: `…/useCheckout.ts:142`.

### Strip prefixes (right-click)

**Right-click** a copy button to manage "strip prefixes" — repo-relative
prefixes to drop so you copy just the part you care about. `*` matches any
single path segment. Prefixes are stored per-origin in `localStorage`, and a
live preview shows the result of each rule.

![Strip-prefix manager popover](docs/strip-prefix-popover.png)

---

## 2. Branch Name from Work Item

Adds a copy button to sprint board cards and work item pages that copies a
ready-to-use branch name.

![Copy a work item as a branch name](docs/branch-name-copy.png)

The branch name is `<prefix>/<id>-<kebab-title>`, where the prefix comes from the
work item type:

| Work item type | Prefix  |
| -------------- | ------- |
| Bug            | `bug`   |
| Change Request | `cr`    |
| User Story     | `us`    |
| Feature        | `feat`  |
| Task           | `task`  |

---

## 3. PR Hotkeys

| Action                                     | Windows         | macOS                  |
| ------------------------------------------ | --------------- | ---------------------- |
| Show only active (unresolved) comments     | `Ctrl` + `→`    | `Ctrl` + `Opt` + `→`   |
| Show all comments                          | `Ctrl` + `←`    | `Ctrl` + `Opt` + `←`   |
| Copy source branch name to clipboard       | `Win` + `]`     | `Cmd` + `Opt` + `]`    |

The macOS bindings differ on purpose: plain `Ctrl` + arrow is reserved by
Mission Control (switch spaces), and plain `Cmd` + `]` is the browser's Forward
navigation — so the Mac shortcuts add `Opt` to avoid both.

---

## 4. PR Dashboard Filters

Adds a **Filter PRs** menu to **My pull requests**. It can independently hide:

- Drafts
- Auto-complete pull requests
- Pull requests with conflicts

Drafts are hidden by default. Filter choices are stored per Azure DevOps origin
in `localStorage` and continue to apply as the dashboard updates.

Its **Order** options are off by default: **Newest update first**, **Drafts last**
and **Group linked PRs**.

**Group linked PRs** puts the PRs of one change together, the backend PR indented
under its frontend PR:

- PRs link when they share a work item. One that is a Feature or an Epic, or is on
  more than 4 open PRs, links nothing. Failing that, PRs in different repos link by
  source branch name.
- The frontend leads: a repo with "API", "backend" or "server" in its name goes
  under one without. Between equals, the oldest PR leads.
- A linked PR that isn't visible in the same section (a hidden draft, or one you
  don't review) shows as a tag instead, like **with web !123 (draft)**. Click it to
  open that PR.

---

## 5. Open PR in VS Code

Adds an **Open in VS Code** button beside the source branch in the pull request
header. It hands the PR to the
[AzDO Pull Requests (Multi-Project)](https://marketplace.visualstudio.com/items?itemName=zacharychristmas.azdo-pull-requests-multiproject)
extension via its `vscode://…/open-pr` deep link. The extension finds the
workspace folder that clones the repository and opens the PR's description page
(where **Checkout** is one click away) — no hunting for the PR in the sidebar.

- **Click** the button — open the PR in VS Code.
- **Alt/Option + click the branch name** — same thing. A plain click still
  navigates to the branch as usual.

The link lands in whichever VS Code window was focused last. If that window
doesn't have the repository open, the extension says so and offers to open the
PR on the web instead — focus the right window and click again.

### Requirements

- VS Code with **AzDO Pull Requests (Multi-Project)** 1.6.0 or newer
  (`zacharychristmas.azdo-pull-requests-multiproject`, on the Marketplace).
- The repository open in a VS Code window and the extension signed in.
- The first click makes the browser ask whether to open VS Code — tick
  "always allow" to skip it next time.

To target VS Code Insiders (or another `vscode://`-compatible editor), set
`localStorage["ado-vscode-uri-scheme"]` on the Azure DevOps origin to its URI
scheme, e.g. `vscode-insiders`.

---

## 6. Work Item Hotkeys

| Action                                | Windows          | macOS           |
| ------------------------------------- | ---------------- | --------------- |
| Save the discussion comment you're editing | `Ctrl` + `Enter` | `Cmd` + `Enter` |

Extra held modifiers are ignored, so `Cmd` + `Ctrl` + `Opt` + `Enter` works too —
the same leniency the pull request comment editor has. Out of the box the work
item form has no comment shortcut: its `Ctrl`/`Cmd` + `Enter` is a form-wide
**Save & Close** that only fires on an exact modifier match. While the cursor is
in a comment editor this shortcut saves just that comment and suppresses the
form-wide binding; elsewhere on the form nothing changes.

Troubleshooting: run `localStorage.setItem("ado-toolbox-debug", "1")` in the
browser console on `dev.azure.com`, reload, and the feature logs what it sees
(`[ADO Toolbox] Work Item Hotkeys: …`) when it arms and on every Ctrl/Cmd+Enter.

---

## 7. Work Item Modal

On a pull request, clicking a row in the **Work items** side panel opens that
work item in an on-page modal instead of navigating away from the PR.

- **Click** the row — open the work item in the modal.
- **Cmd/Ctrl/Shift + click** or **middle-click** — browser default (new tab).
- **Esc**, the **×**, or clicking the backdrop — close the modal.
- **Open full page ↗** in the modal header — the regular work item page.

The modal hosts the real work item form (`?fullScreen=true`, so no ADO header
or hub navigation), so editing, commenting and saving all work as usual — and
the Toolbox's work item features apply inside it. The side panel does not
refresh when the modal closes; reload the PR to see updated titles or states.

---

> **Upgrading from the old scripts?** This replaces the three separate scripts
> (`azureDevopsPRs-filePath`, `azureDevopsPRs-hotkeys`,
> `azureDevops-branchNameFromWI`). Uninstall those from your userscript manager
> first to avoid duplicate buttons.

---

## 8. Work on in Claude

Adds a `>_` button beside the work item title that hands the item to a launcher
on **your own machine** — for example a terminal that starts a Claude Code
session with the work item's context already loaded.

Nothing runs until you say so: the **first click opens a small setup popover**
with a URL template, prefilled with `hammerspoon://cc-wi?id={id}`. Edit it if
your launcher differs, then **Save & open**. `{id}` is replaced with the work
item id and the button navigates to the result, so your OS opens whatever
handles that scheme (the browser asks once whether to allow it — tick
"remember"). The template is stored in that browser only; **right-click** the
button any time to change or clear it.

Reference setup on macOS with [Hammerspoon](https://www.hammerspoon.org/) and
iTerm2, where `cc-wi <id>` is a local script that fetches the work item and
starts Claude Code on it:

```lua
-- ~/.hammerspoon/init.lua
hs.urlevent.bind("cc-wi", function(_, params)
  local id = params and params.id or ""
  if not id:match("^%d+$") then return end   -- the id is all that reaches the shell
  hs.osascript.applescript(string.format([[
    tell application "iTerm"
      activate
      set w to (create window with default profile)
      tell current session of w to write text "cc-wi %s"
    end tell
  ]], id))
end)
```

---

## 9. PR Dashboard Commenters

On **My pull requests**, rows with "N new comments" show the photos of whoever
commented since you last opened the PR, people before service accounts (AI
review, pipelines). **Hover** the updates cell for a card previewing each new
comment — who, when, which file and line, and the first two lines. Hover a
preview to read the whole comment in a panel beside the card; click it to jump
straight to its thread.
**Mark as viewed** in the card's footer clears the new comments without
opening the PR: it records a visit, as opening the PR would, and the row then
says "Marked as viewed" until the list reloads.

**Hover** a comment count with unresolved threads (the orange "2 / 3") for the
same card listing those threads: each one's opening comment, file and line, and
how many replies it has.

Each preview is a thread's opening comment with the reply that matters nested
under it: its newest new comment, or an unresolved thread's latest reply. The
side panel lists every comment in the thread, with that reply highlighted.
Untick **Show whole threads** under **Filter PRs → Previews** for the panel to
show just the preview's comments.

To drop someone (e.g. **Core API Build Service**), open **Filter PRs** and tick
them under **Hide comments from**. The list is stored in `localStorage` on the
Azure DevOps origin, so it survives reloads, and applies to both cards. A
thread opened by someone hidden still shows when someone else replies, with
that opening comment as context.
**Azure Pipelines Test Service** starts out ticked, since it only posts test
results; untick it to see those.

---

## 10. PR Claude Sessions

A **Claude sessions** section in the PR overview's side pane links the
claude.ai sessions behind the PR: any session named in the description or in
a commit's `Claude-Session:` trailer, labelled with its latest commit. Claude
Code only writes those links while a session runs with **Remote Control**, and
they open only for the session's owner.

Optional: a local service on `127.0.0.1:47811` that answers
`GET /claude-sessions?ids=session_…` with `{ "session_…": { "name": "…" } }`
labels each row with the session's name from your `claude agents` list instead.
Your transcripts record the claude.ai id as `"bridgeSessionId":"cse_…"`, so the
service only has to search for it. The script calls it through
`GM_xmlhttpRequest` (Tampermonkey asks once to allow `127.0.0.1`); without the
service nothing changes.

**Resume locally** finds the sessions that never reached claude.ai. Like
*Work on in Claude*, the first click sets up a URL template, here with `{id}`,
`{repo}` and `{branch}` (default `hammerspoon://cc-pr?id={id}&branch={branch}`).

[`cc-pr`](cc-pr) is the reference handler: `cc-pr <pr-id> [branch]` searches
every `~/.claude*/projects` transcript for the PR's URL, number or branch in
prompts and Claude's own messages, then resumes the pick (or `claude attach`es
a background session). `--bg` makes the pick a background agent and attaches to
it; with `--no-attach` it only starts it and prints its short id and name, to
open from your own `claude agents` view (← in an attached terminal opens an agents view without your launch flags,
so new sessions there start in auto mode). `--list` and `--open <transcript>` let
another picker drive it, e.g. a Hammerspoon chooser. macOS, needs
`rg`, `jq` and `fzf`; set `CC_PR_CLAUDE` to resume with extra flags. Simplest
Hammerspoon route:

```lua
-- ~/.hammerspoon/init.lua
hs.urlevent.bind("cc-pr", function(_, params)
  local id, branch = params.id or "", params.branch or ""
  if not id:match("^%d+$") then return end   -- only safe values reach the shell
  if not branch:match("^[%w%._/][%w%._/%-]*$") then branch = "" end
  hs.osascript.applescript(string.format([[
    tell application "iTerm"
      activate
      set w to (create window with default profile)
      tell current session of w to write text "cc-pr %s %s"
    end tell
  ]], id, branch))
end)
```

---

### With the local service: your local sessions

With the local service running, the **Claude sessions** section lists this
machine's Claude Code sessions on the PR instead of the claude.ai links: the
ones named after it, filed in a folder named after it, or behind its commits
first, then a collapsed list of others that only mention it. Each row shows
whether the session is working, idle, open in a terminal or stopped.

- Click a session to open it in your `claude agents` view.
- `>_` opens a box to send it a request: type one and press Enter, or click
  **Update from main**, which sends that request straight away.
  **/retest-pr** and **/mechanical-jake** send `/<skill> PR !<id> (<repo>)`
  instead, for sessions with those skills installed. The session opens in your
  agents view with the request typed and sent.
- **+ New session** starts one on the PR: type what it should do, or click
  **/retest-pr** or **/mechanical-jake**. It's named `pr <id> <title>`, gets
  the PR's link and branch, and opens in your agents view.

The service answers `GET /pr-sessions?pr=<id>&branch=<name>` from
`cc-pr --list`, and `POST /pr-sessions/send` `{ "id", "prompt" }` (JSON with
`X-ADO-Toolbox: 1`) hands the session and request to Hammerspoon
(`ccpr.request`), which opens it as *Send to Claude Code* does, with the PR
(`PR !12309 (CoreAPI): …`) at the start of every request. Without the service
the section shows the claude.ai links and **Resume locally** above.

---

## 11. Send to Claude Code

A `>_` button in each PR comment thread's header hands the thread to a launcher
on your machine, like *Work on in Claude*: the first click sets up a URL
template with `{org}`, `{project}`, `{repo}`, `{id}` (the PR) and `{thread}`
(default `hammerspoon://cc-thread?…`). Only those ids leave the browser.

The reference handler uses [`cc-pr`](cc-pr): `--thread-context` fetches the
thread (with `AZDO_PAT` or your `az` login) and writes it, with instructions, to
a file; `--list` finds the PR's Claude sessions; a Hammerspoon chooser offers
them plus a new session (`--start`), and picking one is the confirmation. The
pick gets a one-line request pointing at the file. The session is told not to
reply on the PR or resolve the thread without asking, since anything posted
there posts as you.

---

## 12. PR Review Clock

Times how long you spend reviewing a PR. **Off by default**: turn it on from the
Tampermonkey menu (**Review clock: turn on**). Off, it does nothing at all.

On a PR you're a reviewer of (not its author) a chip before the vote button
(on a draft, which has no vote button: before **Publish**) starts the clock on your first scroll, click or key in **Files**, or from its
**Start now** button. Only active time counts:

- **Away:** no keyboard or mouse anywhere on the Mac for 5 minutes pauses it.
  When you're back you drop the gap, count it, or stop the review where it began.
  It keeps counting while you test the PR in another tab or the terminal.
- **Still reviewing?** At 60 minutes, then every 30, or after 20 minutes without
  the PR in front of you, it asks, and stays paused until you answer.
- **Time box:** past 30 minutes (changeable in its popover) on the PR that day,
  earlier runs included, the chip turns amber and chimes once.
- **Voting** offers to log the time, with your vote as the outcome; you can fix
  the minutes and add a note. **Stop and log** does the same without a vote.
  A PR's logs on one day add up to one pass, unless you tick **Count as a new
  pass**.

On **My pull requests**, each PR you've logged time on shows it ("57m reviewed"),
and the one the clock is on shows its time today.

With the companion's focus timer running (see [local/](local/)), the chip also
shows the time left in your focus block. A block ending pauses the clock
("break due", then the break's countdown) and the next focus block resumes it;
resume by hand any time. The popover offers the timer's next step: start a
block, take or skip the break, or end it.

The clock is shared by every ADO tab, so one runs at a time; opening another PR
you review offers to move it there. The chip shows your total on the PR, and its popover lists the logged
time, with Edit, Delete and **Add time** for a review you forgot to time.

It needs a local service on `127.0.0.1:47811` (the same one as *PR Claude
Sessions*, reached through `GM_xmlhttpRequest`):

- `GET /idle` → `{ "idle": <seconds since the last keyboard or mouse input> }`
- `GET /review-sessions[?repo=<name>&pr=<id>]` → the logged reviews
- `POST /review-sessions` with `{ "op": "put", "session": {…} }` or
  `{ "op": "delete", "id": "…" }`, as JSON with an `X-ADO-Toolbox: 1` header
  (which a web page can't send without a CORS preflight the service never answers)
- `GET /focus` and `POST /focus` (optional): the focus timer, and reports of the
  PR being timed

Without it the clock still runs but can't tell when you're away, and logged
reviews wait in the browser until the service answers.
[`ado-companion`](local/) implements these and keeps the log on disk;
`pr-review-sync` there can copy it into a Judgment Log each evening.
