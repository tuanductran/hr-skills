# Markdown-First Redesign Plan

> Status: implementation baseline  
> Branch: `redesign/markdown-first`  
> Baseline commit: `8b379bdc8c1c896651b9bf2e67b69a14f307fb65`  
> Scope authority: [ADR 0001](../decisions/0001-markdown-first-product-scope.md) and Issues [#287](https://github.com/tuanductran/hr-skills/issues/287), [#288](https://github.com/tuanductran/hr-skills/issues/288), [#289](https://github.com/tuanductran/hr-skills/issues/289)

## 1. Objective

Reduce HR Skills to a maintainable Markdown-first Agent Skills repository. Markdown remains the canonical source for HR knowledge, skill behavior, prompts, and examples. Code is retained only where it provides a demonstrable authoring, validation, build, or distribution benefit.

This is a staged redesign, not a destructive rewrite. All existing HR skill content must remain available. A capability is not removed until its consumers, dependencies, generated outputs, and replacement (if any) have been identified.

## 2. Non-negotiable invariants

1. Preserve the root `SKILL.md` router and every existing `skills/**` source file.
2. Keep the canonical skill format compatible with the Agent Skills specification: a skill directory with a required `SKILL.md` and optional Markdown references/assets.
3. Keep human-authored Markdown as the only source of HR domain knowledge.
4. Keep Bun as the repository's JavaScript runtime/package manager while retained TypeScript tooling still exists; do not introduce Node-only or Next.js requirements into the target architecture.
5. Do not introduce a hosted API, database, authentication service, planner, workflow runtime, or application platform as a prerequisite for using or building skills.
6. Make removals only after a dependency-aware migration and validation plan exists.
7. Keep this work isolated to `redesign/markdown-first`; do not rewrite `main`, release tags, branch protection, or unrelated branches.

## 3. Current repository inventory

The baseline contains 1,200 tracked files: 826 under `skills/`, 161 under `packages/`, 49 under `apps/`, 35 under `docs/`, 11 under `playground/`, and the remainder in repository configuration, workflows, examples, registry, and contributor tooling.

### Canonical product — KEEP

| Path | Role | Direction |
|---|---|---|
| `SKILL.md` | Root skill router | Keep; audit links and routing after structural changes |
| `skills/hr-*/` | HR skill source content | Keep all content; no bulk rename or deletion |
| `docs/product/` | User-facing usage guidance | Keep and simplify to match supported distribution formats |
| `examples/` | Examples illustrating skill usage | Keep Markdown examples; classify code/runtime examples separately |

### Build and maintenance — KEEP / SIMPLIFY

| Path | Current responsibility | Initial disposition |
|---|---|---|
| `packages/hr-skills-build/src/server/build/` | Creates `.zip` and `.skill` archives | Keep the archive builder; isolate it from unrelated subsystems |
| `packages/hr-skills-build/src/server/validation/` | Skill structure and metadata validation | Keep the minimum validator required by the authoring/build workflow |
| `packages/hr-skills-ref/src/server/` | Parsing, schema, validation, loading, prompt helpers | Audit exports; retain only functions directly used by build/validation |
| `packages/hr-skills-build/src/server/registry/` | Registry generation | Optional; retain only if the registry is a required distribution/discovery contract |
| `packages/hr-skills-build/src/server/build/sync.ts` | Synchronizes generated platform metadata | Optional adapter task; do not make it the canonical source |
| `docs/engineering/skill-matrix.md` | Generated inventory and maturity report | Generated documentation; decide whether it remains useful after build simplification |
| `scripts/` | Root maintenance scripts | Keep thin entrypoints only when they orchestrate retained operations |

The archive builder now imports `ROOT_DIR` from the local `hr-skills-build/src/server/shared/root.ts` helper and the root `build-skills` command no longer prebuilds `hr-skills-ref`. The build package still depends on `hr-skills-ref` for Agent Skills specification/schema validation, so that workspace dependency remains until the validator is replaced or reduced. Other current dependencies include `valibot`, `yaml`, `tsdown`, and `@clack/prompts`; these should be evaluated against their actual retained consumers before package consolidation.

### Packages — INITIAL CLASSIFICATION

| Package | Current scope | Direction |
|---|---|---|
| `packages/hr-skills-build` | Build, validation, sync, matrix, docs data, registry, planner/runtime/search/service/evaluation | Retain a reduced build/validation core; classify every other subsystem before removal |
| `packages/hr-skills-ref` | Shared parsing, schemas, loading, validation, prompt utilities | Retain only if a clean, smaller build implementation cannot own these few reusable functions without duplication |
| `packages/hr-skills` | Publishable CLI for discovery, planning, execution, evaluation, registry, signals | Defer the broad CLI; assess whether a minimal build/validate CLI is actually needed |
| `packages/hr-skills-tsdoc` | TypeScript API documentation generation | Defer; no longer a core product requirement |

The package manifests currently expose substantially more than the archive workflow needs. Package removal must follow an import/consumer map, not package names or directory size alone.

### Applications and experiments — DEFER

| Path | Current scope | Direction |
|---|---|---|
| `apps/web` | Next.js documentation/catalog and planner/runtime/product surfaces | Defer as a product surface; keep only if a later decision identifies a concrete requirement |
| `apps/discord-bot` | Discord commands and registry-backed interactions | Defer |
| `playground/next-app` | Next.js integration experiment | Defer |
| `playground/vite-app` | Vite integration experiment | Defer |

No app or playground should be a dependency of skill authoring, validation, or archive generation.

### Advanced subsystems — DEFER pending dependency proof

- Hosted HTTP/API, authentication, external service contracts, and deployment infrastructure.
- Planner, orchestration, workflow execution, and runtime services.
- Search/recommendation/intelligence services beyond static Markdown navigation.
- Evaluation platform and application-specific test fixtures beyond deterministic skill/build validation.
- Generated API documentation and public SDK surfaces not required by the retained workflow.

Deferred does not mean deleted. Review open roadmap issues before changing their status.

### CI and repository automation — SIMPLIFY

The baseline has nine workflows:

| Workflow | Initial direction |
|---|---|
| `.github/workflows/lint.yml` | Keep Markdown lint and relevant formatting; remove unrelated app/package checks after inventory |
| `.github/workflows/validate.yml` | Keep skill structure/frontmatter validation |
| `.github/workflows/test.yml` | Reduce to tests for retained build/validation code |
| `.github/workflows/typecheck.yml` | Remove only if no retained TypeScript implementation remains |
| `.github/workflows/matrix.yml` | Optional; keep only if generated matrix remains a maintained product artifact |
| `.github/workflows/knip.yml` | Remove if package consolidation eliminates the need |
| `.github/workflows/skill-review.yml` | Review value and runtime cost; retain only if deterministic and scoped to canonical skills |
| `.github/workflows/publish.yml` | Reconcile with the actual supported archive/release channel |
| `.github/workflows/release.yml` | Simplify or remove if the repository no longer publishes multiple packages |

Do not change required branch-protection checks until the replacement workflows exist and pass.

## 4. Target architecture

The intended repository shape is deliberately small:

```text
hr-skills/
├── SKILL.md
├── skills/
│   └── hr-*/
│       ├── SKILL.md
│       └── references/       # optional, only when useful
├── docs/
│   ├── authoring/
│   ├── usage/
│   └── architecture/
├── examples/                 # Markdown-first examples
├── scripts/                  # thin maintenance/build entrypoints
├── packages/                 # only if a reusable build API is justified
├── .github/workflows/        # minimal Markdown + skill build checks
├── README.md
├── CONTRIBUTING.md
└── LICENSE
```

This is a target, not a command to move every existing file immediately. Existing platform-specific manifests or adapters may remain in their appropriate integration directory while they are supported, but they must not define the canonical skill content.

## 5. Minimal retained workflow

The expected minimum workflow is:

1. Discover skill directories and read each `SKILL.md`.
2. Validate required frontmatter, directory/name consistency, required fields, and references.
3. Validate Markdown quality and local links.
4. Build reproducible distribution archives from the root router, skill tree, license, and user guide.
5. Verify archive contents, including that every shipped skill contains its `SKILL.md`.
6. Report failures with actionable file paths and exit codes.

Generated registries, marketplace manifests, API docs, application data, planner plans, and runtime bundles are not prerequisites unless an explicit compatibility requirement proves otherwise.

## 6. Implementation sequence

### Phase 0 — Baseline and safety

- Record the baseline commit and branch.
- Inventory every root command, workspace, package export, workflow, generated artifact, and major subsystem.
- Capture the current build output and validation behavior.
- Confirm that all skill source files remain unchanged.

### Phase 1 — Build dependency reduction

- Trace the archive builder's imports and runtime requirements.
- Separate archive construction from planner/runtime/search/evaluation modules.
- Reduce the shared reference package to the minimum parser/schema/validator surface, or inline the small build-only helpers if that produces a simpler and more testable design.
- Preserve ZIP and `.skill` archive contracts until compatibility is explicitly reviewed.
- Add clean-checkout tests for archive contents and reproducibility.

### Phase 2 — Command and package consolidation

- Map every root script to a real consumer.
- Remove commands only after their capability is classified as deferred or replaced.
- Keep root scripts as thin Bun entrypoints.
- Keep a package only if at least two retained consumers need a reusable API or a package boundary materially improves testing/maintenance.

### Phase 3 — Docs and product surface cleanup

- Rewrite README and contributor instructions around Markdown authoring, validation, and archive distribution.
- Move or mark historical architecture/roadmap material so it no longer reads as an active commitment.
- Preserve platform-specific installation instructions only for formats that remain supported.

### Phase 4 — CI and release simplification

- Reduce workflows to Markdown quality, skill validation, archive build, and focused tests.
- Remove redundant app, playground, cross-platform TypeScript, and package-release jobs only after dependencies are gone.
- Update required checks only after replacement checks are green.

### Phase 5 — Final verification

- Verify no skill source file was lost or unintentionally modified.
- Run all documented local commands from a clean checkout using Bun.
- Build and inspect both supported archive formats.
- Verify generated artifacts are reproducible or explicitly removed from the supported workflow.
- Review the complete branch diff before proposing a PR.

## 7. Acceptance checklist

- [ ] Every root command is mapped to a retained use case or a deprecation decision.
- [ ] Every workspace and package export has a consumer/dependency classification.
- [ ] Every app, playground, generated artifact, and workflow has a disposition.
- [ ] The archive builder works without planner/runtime/search/evaluation/application dependencies.
- [ ] Every existing HR skill source remains present.
- [ ] README and contributor docs describe the actual minimal workflow.
- [ ] CI validates Markdown, skill structure, and distribution artifacts.
- [ ] No changes are made to `main`, release tags, or unrelated branches.
