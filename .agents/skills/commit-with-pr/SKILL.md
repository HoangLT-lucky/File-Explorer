---
name: commit-with-pr
description: Commit File Explorer feature changes and prepare a pull request title, description, and reviewer comments. Use on commit requests, including a bare “commit”, or for PR drafting without committing.
---

# Commit and prepare PR text

For a draft-only request, leave Git unchanged and return the requested text. For a commit request, inspect the branch, staged diff, unstaged changes and untracked files. If feature work is on the default branch, use the project's feature branch workflow before committing unless the user explicitly chose the current branch.

## Commit

1. Identify the intended PR base and scope. Review the whole branch against its merge base, including earlier commits and the pending changes.
2. Run the checks appropriate to the changes. Record actual results, skipped checks, failures and platform limitations.
3. Stage the feature's files or hunks explicitly. Preserve unrelated changes, including staged entries. Use a path-limited commit for unrelated staged files when the chosen paths contain only intended changes. Review the exact commit diff and check whitespace. If there is nothing to commit, report that and skip the commit.
4. Use a concise imperative subject such as `feat(explorer): restore independent tab histories`. Include motivation, important trade-offs and verification in the body when useful. Verify the resulting SHA, branch and working tree.

## PR draft

Use the repository PR template when present. Otherwise follow the examples in `docs/pull-requests/`. Return the draft in chat or link the requested draft file. Base the text on the full proposed PR diff.

- **Title** — Summarize the outcome in one line.
- **Description** — Explain the problem, user-visible changes, validation evidence, and relevant risks or migration steps. Identify the base for stacked work.
- **Reviewer comments** — Draft concrete review prompts tied to changed files or behavior. Include a useful verification step and expected outcome. Avoid invented reviewer feedback.

Report the commit separately from publication. Push, open a PR or post comments only when the user authorizes those actions. Check for an existing PR before creating one.
