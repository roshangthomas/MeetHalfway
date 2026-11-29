---
name: review-bugbot
description: Pre-merge bug review of a pull request or branch diff. Use before merging any PR, or when asked to run bugbot, review a PR or branch for bugs, or check that a diff is safe to merge. Reports only verified defects as a severity-sorted table. Read-only unless asked to fix.
argument-hint: "[PR number | branch name | uncommitted]"
---

# Review Bugbot

A focused bug hunt over one diff. The output is a short list of real, verified defects to fix or track before merging. This is not a style review.

## 1. Pick the target

Work out what to review from the argument:

| Argument | Diff | Context |
|---|---|---|
| PR number, `#n` or PR URL | `gh pr diff <n>` | `gh pr view <n> --json title,body,baseRefName,headRefName,headRefOid,files` |
| Branch name | `git fetch origin`, then `git diff origin/main...<branch>` (use `origin/<branch>` if there is no local branch) | `git log --oneline origin/main..<branch>` |
| None (default) | `git fetch origin`, then `git diff origin/main...HEAD` | `git log --oneline origin/main..HEAD` |
| `uncommitted` (only when explicitly asked) | `git diff HEAD`, plus `git status --short` for untracked files | none |

- If `gh` is wrapped by a shell function or plugin that fails, call the binary directly (`command gh`, or its full path from `whence -p gh`).
- If a PR's base branch is not `main`, diff against that base.
- Don't switch branches or stash to get at the code. To read a PR's files at its head, run `git fetch origin pull/<n>/head` and then `git show FETCH_HEAD:<path>`.
- If the diff is empty, say so in one sentence and stop.

## 2. Gather context

- Read the repo's `CLAUDE.md`. Its rules are the Low-severity checks below.
- Read the PR title and description (or commit messages) to learn the intent. Code that does something different from the stated intent counts as a finding.
- Review the diff, not the whole repo. Open a changed file in full, at the reviewed revision, when the hunk alone can't show whether something is a bug. Typical cases: hook dependencies, effect cleanup, type definitions, navigation param lists, and callers of a changed signature.
- Follow code outside the diff only as far as you need to confirm or rule out a finding.

## 3. What to look for

Real defects come first:

- **Logic:** inverted or wrong conditions, off-by-one errors, wrong units (metres vs km, seconds vs minutes, ms vs s), the wrong variable, dead branches, and broken sort, filter or fallback order.
- **Null/undefined:** optional API fields, empty arrays, `find()` returning `undefined`, unchecked `route.params`, and `JSON.parse` of stored values.
- **Async:** stale responses overwriting newer ones, state set after unmount, a missing `AbortController` or cleanup, promises that are never awaited, `Promise.all` where one failure shouldn't sink the rest, and debounce/submit races.
- **Error handling:** loading states that never clear, swallowed errors, raw technical text shown to users, and a missing fallback where `CLAUDE.md` requires one.
- **React hooks:** missing or wrong dependencies (stale closures), effects that re-run in a loop, conditional hook calls, and unstable list keys that change behaviour.
- **Navigation:** params that don't match the route's param-list type, params that can't be serialised, and navigating to a screen that isn't registered.
- **Platform:** iOS/Android differences that break one platform, such as permissions, `Platform.OS` branches, elevation vs shadow, keyboard handling, `Linking` URL schemes and safe areas.
- **Security:** API keys or tokens in logs, URLs, error messages or committed files; API responses used without validation; precise user locations written to logs.
- **Data loss:** AsyncStorage writes that overwrite existing data, schema changes that drop fields, and saved data thrown away when parsing fails.

Report violations of the `CLAUDE.md` rules in changed lines as **Low**. These include `console.*` instead of `logger`, `any` or `@ts-ignore`, hardcoded error strings or colours, interactive elements missing `accessibilityLabel` or `accessibilityRole`, and files that grow past 300 lines.

Don't report style or naming nits, formatting, "consider…" suggestions, or hypothetical future problems. Skip pre-existing issues on lines the diff didn't touch, unless the diff makes them reachable or worse.

## 4. Verify every finding

Report a finding only after you have confirmed it:

1. Re-read the exact code at the line you cite, in the reviewed revision.
2. Trace the failure: which input or sequence of events triggers it, and what the user sees or what breaks.
3. Look for guards that already prevent it, such as callers, types, wrappers or the API client.
4. If running something would settle it, run it, for example a targeted `npx jest <path>` or `npm run verify`. It must run against the reviewed revision. If that revision isn't checked out, use a temporary detached worktree (`git worktree add --detach <tmp> FETCH_HEAD`, then `npm ci`), and remove the worktree afterwards.

If you can't confirm a finding, drop it. Never report "might" or "possibly" findings.

**Large diffs:** you may split the changed files across a few read-only reviewer subagents. Tell them explicitly not to edit anything, and ask each one to return candidate findings with `file:line` and a failure scenario. Their output is only a list of candidates. Verify each one yourself, as above, before it goes in the table.

## 5. Severity

- **High:** a crash, a wrong result presented as correct, data loss, a security exposure, a core flow (search, results, directions) broken for common input, or `npm run verify` failing because of the diff.
- **Medium:** broken behaviour in a realistic but narrower case, such as one platform, an error path, a slow network or an unmount race, or an error or hang that users can see.
- **Low:** a `CLAUDE.md` rule violation, or a minor defect with little user impact.

## 6. Report

- **No diff:** one sentence saying there was nothing to review.
- **No issues:** reply with exactly `Bugbot found no bugs`.
- **Otherwise:** a compact markdown table with one row per finding, sorted High, then Medium, then Low, using exactly these columns:

```markdown
| Severity | Location (file:line) | Finding |
|---|---|---|
| Medium | src/path/File.tsx:42 | <the defect>. <A concrete scenario showing how it fails for the user.> |
```

- Location is the repo-relative path plus the line number in the new version of the file.
- Each Finding states the defect and a concrete failure scenario in one or two sentences.
- After the table you may add one line giving the count per severity. Add nothing else: no preamble and no summary of the diff.

## 7. Merge gate

- Fix every High and Medium finding before merging, unless the user explicitly accepts it.
- Low findings may be fixed in the PR or tracked as follow-ups.
- After fixes are pushed, run this skill again on the updated diff. The PR is ready to merge once no unaccepted High or Medium findings remain.

## Ground rules

- Read-only by default. Don't edit files, commit, push, comment on the PR or switch branches. Fix findings only when the invoker explicitly asks, then run the review again.
- Keep verification side-effect free. Running `npm run verify`, `npx jest` and `git show` is fine. Anything that changes the working tree or the remote is not.
