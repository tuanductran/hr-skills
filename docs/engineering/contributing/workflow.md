# Repository workflow

## Purpose

One authoritative page covering environment setup, local commands, and the fork → PR path, so
contributors don't have to reverse-engineer `package.json` scripts or piece together rules
from multiple files.

## Explanation

The repository is a Bun workspace orchestrated by Turborepo. Almost every contributor-facing
command is a `bun run <script>` defined in the root `package.json`, several of which delegate
to `turbo run <task> --filter=<package>` so they execute in the right workspace package with
caching. This section documents each command's effect, not just its name.

## Existing behavior — development setup

**Requirements — [Existing]:**

- [Bun](https://bun.sh/) ≥ 1.3.9 (the repository pins `bun@1.3.14` as `packageManager` in
  `package.json`)
- Node.js is **not** required — Bun handles install, run, and workspace resolution
- Git

**Setup — [Existing]:**

```bash
git clone https://github.com/tuanductran/hr-skills.git
cd hr-skills
bun install
```

`bun install` triggers two lifecycle scripts defined in `package.json`:

- `preinstall`: `bunx only-allow bun` — this will error out if you try `npm install` or
  `yarn install` instead of `bun install`.
- `prepare`: `lefthook install` — installs git hooks (for example commit message linting via
  `commitlint`).

## Existing behavior — local development commands

| Command | What it does |
|---|---|
| `bun run validate` | Core validation: Agent Skills format, HR authoring rules, root-router consistency, duplicate detection, semantic warnings, and security checks |
| `bun run validate:integrations` | Platform integration validation: Claude marketplace, generated registry, and relevance-signal consistency |
| `bun run sync` | Regenerates `.claude-plugin/marketplace.json` from skill frontmatter |
| `bun run matrix` | Regenerates `docs/engineering/skill-matrix.md` |
| `bun run registry` | Regenerates `registry/skills.json` (see `docs/engineering/registry.md`) |
| `bun run signals` | Regenerates `registry/relevance-signals.json` from evaluation golden fixtures (see `docs/engineering/usage-informed-relevance.md`) |
| `bun run discover "<query>"` | Searches the generated registry by text/domain (see `docs/engineering/search.md`) |
| `bun run recommend <skill-id>` | Related-skill recommendations from the registry (see `docs/engineering/recommendations.md`) |
| `bun run check` | Biome check, no writes |
| `bun run lint` | Biome check only; does not modify files |
| `bun run lint:fix` | Biome check with autofixes; modifies files |
| `bun run format` | Biome formatter |
| `bun run lint:md` | markdownlint + case-police on Markdown |
| `bun run lint:md:fix` | Same, with auto-fix |
| `bun run lint:links` | Validates Markdown links in `docs/` and `skills/` |
| `bun run typecheck` | TypeScript check for `hr-skills-build` and its workspace dependencies |
| `bun run build` | Build `hr-skills-build` and its workspace dependencies via Turborepo |
| `bun run build-skills` | Build the distributable ZIP and `.skill` archives |
| `bun run test` | Tests for `hr-skills-build` and its workspace dependencies |
| `bun run test:e2e` | Runs the web application's Playwright end-to-end suite |
| `bun run knip` | Detects unused files/dependencies |
| `bun run plan "<intent>"` | Generates an execution plan for a user intent (see `docs/engineering/planner.md`) |
| `bun run execute "<intent>"` | Generates a plan and runs it through the workflow runtime (see `docs/engineering/runtime.md`) |
| `bun run evaluate` | Runs the evaluation framework (see `docs/engineering/evaluation.md`) |
| `bun run changeset` / `bun run release` | Versioning/release |

The table reflects the current root `package.json` scripts. The root `build`, `test`, and
`typecheck` commands are deliberately scoped to `hr-skills-build` and its workspace
dependencies; they do not run every app, playground, or package. The
[`.agents/skills/turbo/SKILL.md`](../../../.agents/skills/turbo/SKILL.md) reference covers
Turborepo tasks and their package filters. The remaining commands (`check`, `lint`,
`lint:fix`, `format`, `knip`, `changeset`, and `release`) are root Bun scripts; see
[`.agents/skills/bun/SKILL.md`](../../../.agents/skills/bun/SKILL.md) for Bun-specific guidance.

**[Existing]** CI (`.github/workflows/`) runs `knip.yml`, `lint.yml`, `matrix.yml`,
`publish.yml`, `release.yml`, `skill-review.yml`, `test.yml`, `typecheck.yml`, and
`validate.yml` as separate jobs.
CONTRIBUTING.md's pre-submit checklist covers the local-command equivalents of these
(`bun run typecheck`, `test`, `validate`, `validate:integrations`, `build-skills`, `lint:md`, `knip`); it doesn't enumerate every
CI workflow filename, since `publish.yml`/`release.yml`/`skill-review.yml` run
automatically on merge and aren't something a contributor triggers locally.

## Existing behavior — testing and validation

Minimum bar before opening a PR, per CONTRIBUTING.md, cross-checked against AGENTS.md and CI.
The build, test, and typecheck commands below cover the retained build package and its workspace
dependencies, not every application or playground:

```bash
bun run validate              # core skill and router validation
bun run validate:integrations  # marketplace and registry integration checks
bun run check                  # Biome check; no writes
bun run lint:md                # Markdown lint
bun run typecheck              # hr-skills-build and dependencies
bun run build                  # hr-skills-build and dependencies
bun run test                   # hr-skills-build and dependencies
bun run build-skills           # generate ZIP and .skill distribution archives
```

**[Proposed]** Also run locally, since CI checks them separately:

```bash
bun run lint:links    # no broken links in docs/ or skills/
bun run knip           # no unused files/dependencies
```

## Step-by-step: fork → development → pull request

1. **Fork** the repository on GitHub.
2. **Branch from `dev`, not `main`.** **[Existing, AGENTS.md]** `main` is the publishing
   branch (used via `npx skills add tuanductran/hr-skills`) and only contains released
   skills; direct commits to it are forbidden, and pull requests must target `dev`.
3. **Develop** your change — new skill, edit, doc fix, or tooling change.
4. **Run the full validation suite locally** (previous section).
5. **Commit using Conventional Commits.** **[Existing, AGENTS.md]**:

   ```text
   <type>(<scope>): <short summary>
   ```

   - Imperative mood ("add", "fix", not "added", "fixes")
   - Summary under 72 characters
   - Scope = skill or package name when the change is isolated
   - Reference issues in the body when relevant (`Closes #42`)

   Example:

   ```text
   feat(hr-recruiting): add ATS integration prompts
   ```

6. **Open a pull request against `dev`**, filling in `.github/pull_request_template.md`:
   what changed, content type (skill definition / competency framework / interview questions
   / assessment criteria / recruiting workflow / AI prompt / documentation / tooling), why,
   related issue, and the validation checklist.
7. A maintainer reviews and merges. **[Existing]** `.github/CODEOWNERS` lists a single owner
   (`@tuanductran`) for the entire repository. **[Resolved, see `GOVERNANCE.md`]** review
   turnaround has a working target of 7 days (best-effort, not a guaranteed SLA) — see
   [`GOVERNANCE.md`'s review and approval workflow](../../../GOVERNANCE.md#review-and-approval-workflow).
8. Periodically, `dev` is released to `main` via the release process — see
   [`docs/operations/release.md`](../../operations/release.md) for the full five-stage lifecycle (changeset → merge →
   automated release PR → merge → tag/publish). There is no fixed cadence; a release is cut
   when the maintainer decides `dev` is ready to ship.

## Best practices

- Keep PRs scoped to one skill or one concern — mirrors the commit scope convention and eases
  review given the single-owner review model.
- After adding or removing a skill, run `bun run sync` and `bun run matrix` locally so the
  diff to generated files (`.claude-plugin/marketplace.json`, `docs/engineering/skill-matrix.md`) is
  included in your PR rather than left for a maintainer to regenerate.

## Common mistakes

- Opening a PR against `main` instead of `dev`.
- Running `npm install` or `yarn install` — blocked by `preinstall`, but worth knowing in
  advance so the resulting error isn't confusing.
- Forgetting to run `bun run sync` after adding a new skill directory, leaving
  `.claude-plugin/marketplace.json` stale relative to `skills/`.

## Suggested improvements

- **[Merged]** CONTRIBUTING.md's checklist now includes `lint:links`, `test`, and `knip` to
  match what CI actually enforces.

## Unknown or ambiguous information

- **[Resolved]** PR review turnaround target and ownership model — see
  [`GOVERNANCE.md`](../../../GOVERNANCE.md#review-and-approval-workflow). A backup-reviewer path
  doesn't exist yet since there is a single maintainer; `GOVERNANCE.md` documents how that
  would extend via path-scoped `CODEOWNERS` entries if it's added later.
- **[Resolved]** `dev` → `main` release cadence — see [`docs/operations/release.md`](../../operations/release.md);
  it's maintainer-triggered, not scheduled.
