# Retained Tooling Inventory

> Baseline: `8b379bdc8c1c896651b9bf2e67b69a14f307fb65`  
> Branch: `redesign/markdown-first`  
> Status: manifest-level audit; implementation-level import tracing is still required before deletion.

This inventory classifies the root commands and package boundaries visible in the baseline manifests. It is intentionally conservative: a command marked "defer candidate" is not approved for deletion until source imports, generated outputs, workflow consumers, and release consumers have been checked.

## 1. Root command inventory

| Command | Current implementation | Classification | Rationale / next action |
|---|---|---|---|
| `build` | `turbo run build --filter=hr-skills-build...` | Keep / simplify | Builds only the retained build package and its workspace dependencies |
| `build-skills` | `turbo run build-skills` in `hr-skills-build` | Keep | Core distribution workflow |
| `dev` | Workspace dev tasks | Defer candidate | Primarily serves apps and package watch mode |
| `test` | `turbo run test --filter=hr-skills-build...` | Keep / simplify | Tests the retained build package and its workspace dependencies |
| `test:e2e` | Web Playwright tests | Defer candidate | Depends on the deferred web app |
| `typecheck` | `turbo run typecheck --filter=hr-skills-build...` | Conditional | Checks retained build code and its workspace dependencies only |
| `check` | Biome check over repository | Simplify | Scope to retained source/config; Markdown quality has dedicated checks |
| `lint` | `biome check .` | Keep | Check-only code/config quality gate; safe for CI |
| `lint:fix` | `biome check . --write` | Keep | Explicit autofix command for maintainers |
| `format` | Biome format with `--write` | Simplify | Retain only if code/config remains; do not use as a Markdown source-of-truth mechanism |
| `lint:md` | markdownlint + case-police | Keep | Core Markdown quality gate |
| `lint:md:fix` | markdownlint/case-police autofix | Keep | Local authoring convenience |
| `lint:links` | markdown-link-check for docs and skills | Keep / tune | Keep local-link checks; remote link checks may be flaky and should be separated |
| `knip` | Knip | Defer candidate | Useful only while multi-package TypeScript code remains |
| `sync` | Build package metadata synchronization | Optional adapter | Keep only if a supported platform manifest is still generated from canonical skill metadata |
| `validate` | Build package skill validator | Keep | Core authoring, source structure, and root-router integrity check |
| `validate:integrations` | Marketplace and registry validation | Optional CI/local check | Keeps platform artifact consistency separate from core skill validity |
| `matrix` | Generate skill matrix | Optional | Retain only if maintainers/users actively consume the report |
| `registry` | CLI registry generation | Defer candidate | Not required to create distributable archives |
| `api-docs` | TSDoc generator | Defer candidate | API documentation is not a core Markdown skill deliverable |
| `api-docs:check` | TSDoc drift check | Defer candidate | Follows the TSDoc package disposition |
| `docs-data` | Generated web documentation data | Defer candidate | Web-app specific output |
| `signals` | Relevance signal generation | Defer candidate | Advanced recommendation/discovery capability |
| `plan` | Planner CLI | Defer candidate | Advanced workflow capability |
| `discover` | Discovery CLI | Defer candidate | Assess whether static navigation is sufficient |
| `find` | Discovery CLI alias | Defer candidate | Duplicate command surface unless a minimal local search is proven necessary |
| `list` | List CLI | Defer candidate | Static filesystem navigation can cover the core repository |
| `init` | CLI project initialization | Defer candidate | Not required to author or distribute the canonical library |
| `recommend` | Recommendation CLI | Defer candidate | Advanced product capability |
| `execute` | Plan execution CLI | Defer candidate | Runtime/orchestration capability |
| `evaluate` | Evaluation CLI | Defer candidate | Keep only lightweight deterministic build/validation tests in core |
| `changeset` | Changesets | Conditional | Reassess if the repository stops publishing multiple packages |
| `release` | Changesets versioning | Conditional | Retain only for an explicitly supported release artifact/channel |
| `prepare` | Lefthook install | Optional | Keep only if local hooks materially protect retained workflows |
| `preinstall` | Enforce Bun via only-allow | Keep while package manager is required | Can be removed if no dependency install is needed; Bun remains the preferred tooling runtime |
| `commitlint` | Conventional Commit validation | Optional | Contributor preference, not a product/build requirement |
| `skill-review` | Skill review CLI | Review | Inspect overlap with schema validation and whether it is deterministic and maintainable |
| `audit:imports` | TypeScript import graph audit | Defer candidate | Package-architecture-specific; not needed after consolidation unless a small API remains |

## 2. Package boundary inventory

### `hr-skills-build`

The package manifest currently exposes build/archive, core validation, optional integration validation, sync, matrix, and documentation-data scripts. The archive command no longer builds `hr-skills-ref` as a prerequisite.

- **Retain:** archive construction and skill validation.
- **Conditional:** metadata sync and matrix generation.
- **Defer:** docs-data and any planner/runtime/search/service/evaluation functionality not required by the retained build.
- **Required proof:** trace imports from `src/server/build/build-skills.ts` and `src/server/validation/validate.ts`; identify the smallest shared parser/schema functions they actually call.

The source tree has separate `client` and `server` areas and subsystems for build, docs, evaluation, operations, planner, registry, runtime, search, service, shared utilities, and validation. This is substantially broader than the target build boundary.

### `hr-skills-ref`

The package exposes root, `./client`, and `./server` entrypoints. The retained validator still consumes the server validator for Agent Skills frontmatter/schema checks. Archive root-path resolution no longer imports this package; the build package retains the workspace dependency only for actual validation functionality.

- **Retain only:** parsing, minimal schema/frontmatter validation, filesystem path resolution, and helpers demonstrably consumed by retained scripts.
- **Remove from the retained boundary:** planner/runtime/search/service helpers and browser/client APIs unless a retained consumer is found.
- **Decision gate:** compare keeping a tiny reusable package with moving build-only helpers into the build package. Prefer the option with fewer public exports and less build coupling.

### `hr-skills`

The publishable CLI currently exposes discovery, list, init, recommend, plan, execute, evaluate, skill-review, registry, and signals commands.

- **Defer:** the broad CLI and its advanced command families.
- **Possible future:** a minimal `validate` / `build` command only if it materially improves user experience over documented Bun scripts.
- **Decision gate:** determine whether this package has a supported external consumer and release contract before changing its publishing configuration.

### `hr-skills-tsdoc`

- **Defer:** API documentation generation and its `ts-morph` dependency unless the reduced repository still publishes a TypeScript API.

## 3. Workspace and root dependency direction

The root workspace currently includes `apps/*`, `packages/*`, and `playground/*`, with a broad dependency catalog for Discord, TypeScript, Turbo, tsdown, Valibot, YAML, Playwright, Biome, Changesets, Lefthook, Markdown linting, and other tooling.

Target direction:

- Remove app and playground workspaces only after their deferred status and any required documentation extraction are confirmed.
- Remove Turbo if the remaining build can be expressed as a small number of explicit Bun scripts without losing deterministic ordering.
- Keep Markdown lint/link tools that protect canonical Markdown.
- Keep TypeScript/build dependencies only for the retained build implementation.
- Remove Playwright, Discord, TSDoc, planner/runtime, and release dependencies when no retained consumer remains.
- Regenerate the lockfile using Bun after each dependency boundary change; never hand-edit the lockfile.

## 4. Workflow inventory

| Workflow | Required future behavior |
|---|---|
| `lint.yml` | Markdown lint, optional code/config lint, local-link validation |
| `validate.yml` | Skill frontmatter, structure, references, and metadata validation |
| `test.yml` | Focused tests for retained validation and archive code |
| `typecheck.yml` | Conditional on retained TypeScript |
| `matrix.yml` | Conditional on retaining the generated matrix |
| `knip.yml` | Conditional on retaining multiple packages |
| `publish.yml` | Reconcile with the actual archive distribution channel |
| `release.yml` | Reconcile with package publishing; do not retain by default |
| `skill-review.yml` | Review for overlap with deterministic validation and maintenance cost |

Workflow deletion is gated on replacement CI being green and branch-protection requirements being inspected. No branch-protection changes are authorized by this inventory.

## 5. Changes already applied on `redesign/markdown-first`

- Core `validate` no longer requires `.claude-plugin/marketplace.json` or `registry/skills.json`.
- `validate:integrations` preserves those checks as a separate command.
- `lint` is now check-only; write operations are explicit through `lint:fix` and `format`.
- Default `build`, `test`, and `typecheck` commands are scoped to `hr-skills-build` and its workspace dependencies; the web/playground smoke build is no longer part of the core test workflow.
- CI invokes core validation and integration validation as distinct steps.
- Archive builder and build-package path constants use a local root resolver; the direct archive-builder import from `hr-skills-ref/server` has been removed.
- No skill content, apps, package directories, lockfile, or platform adapters have been deleted.

These source changes are committed to the redesign branch. PR #299 has passed GitHub Actions on Ubuntu and Windows: tests, core/integration validation, typecheck, Biome/Markdown lint, Markdown link checks, import audit, Knip, and clean-checkout archive build.

## 6. Dependency tracing required before implementation removals

1. Trace `build-skills.ts` imports and test the smallest viable build dependency graph.
2. Trace `validate.ts` imports and record the validator's actual schema/runtime requirements.
3. Search all workspace imports of `hr-skills-ref` and `hr-skills-build`; distinguish app-only imports from build-critical imports.
4. Trace generated outputs (`registry/skills.json`, `docs/engineering/skill-matrix.md`, `.claude-plugin/marketplace.json`) back to their source inputs and consumers.
5. Trace every root command to package scripts, source entrypoints, and workflow callers.
6. Capture clean-checkout behavior before and after each reduction.

Until these checks are complete, this document is an inventory and classification, not authorization for bulk deletion.
