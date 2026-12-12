---
name: start-feature-branch
description: Start each distinct File Explorer feature or implementation phase on its own Git branch before editing. Also use when asked to create a feature branch or when a feature is ready to commit on main.
---

# Start a feature branch

- Inspect `git status --short --branch`, local and remote branch names, and recent commits. Identify the requested feature and its intended base.
- Honor an explicit branch or base. Otherwise use the repository default branch for independent work. Use a dependency branch for stacked work only when the feature depends on its unmerged changes. Report the chosen base and starting SHA.
- Name the branch `feature/<short-kebab-case-feature>`. Include the phase number when provided, as in `feature/phase-09-tabs-windows-workspaces`. Use `fix/` for a standalone bug fix.
- Continue on an existing branch for the same feature. For a new feature, check the name with `git check-ref-format --branch` and create it with `git switch -c <branch> <base>`. If only a matching remote branch exists, track it. Resolve unrelated name collisions with a more specific slug.
- Preserve local edits and staged work. If feature edits already exist on the intended base, create the branch there with those edits intact. If switching would overwrite work or mix unrelated changes, stop and explain the conflict. Avoid automatic stashing, resets, and history rewrites.
- Verify the branch and working tree. Continue the requested implementation, or finish after branch creation for a branch-only request.
