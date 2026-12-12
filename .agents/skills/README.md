# Project skills

## Stageshow

Use [`stageshow/SKILL.md`](stageshow/SKILL.md) for UI illustrations, product mockups,
feature cards, cursor demos and motion walkthroughs. Invoke `$stageshow` for a
matching task. Its references and examples can inform relevant UI/UX work;
its faux interfaces are illustrative rather than implementations of filesystem
behavior.

The complete skill is checked in as ordinary files so a fresh checkout has all
instructions, examples, scripts and assets without initializing a submodule.
Codex discovers project skills under `.agents/skills`; see the
[official skill guide](https://learn.chatgpt.com/docs/build-skills).

### Source and licensing

- Upstream: https://github.com/benjitaylor/skills
- Revision: `299140fafd08df55a9c234e610c3f64af3f45531`
- Imported directory: `stageshow/` (372 tracked files, byte-for-byte unchanged)
- Skill metadata version: `1.1.1`
- Vendored: 2026-12-12
- Source license: [`stageshow/LICENSE`](stageshow/LICENSE) (MIT)
- Third-party assets: [`stageshow/NOTICE.md`](stageshow/NOTICE.md), including linked per-asset notices
- The adjacent `AGENTS.md` is preserved from the upstream repository.

The original local Git checkout is preserved at
`.tooling/skill-sources/benjitaylor-skills` and ignored by this repository.
It is not required to use the committed skill and is not available in fresh clones.

### Maintenance and checks

Keep the complete skill folder together. Review upstream changes before replacing
it, preserve licenses and notices, and update the pinned revision above. Do not
copy `.git`, dependencies, build outputs, recordings or credentials into the
vendored skill.

This is an independent React 18 example/tooling project, not an explorer workspace
package. The root ESLint and Prettier checks explicitly exclude vendored skills.
Follow the skill's own README and `AGENTS.md` for its `npm run typecheck`,
`npm run check:css` and rehearsal workflow when changing its code. Vendoring only
verified file integrity; it did not install dependencies or run motion rehearsals.
