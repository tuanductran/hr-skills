# Build and Validation Dependency Audit

> Baseline: `8b379bdc8c1c896651b9bf2e67b69a14f307fb65`  
> Branch: `redesign/markdown-first`  
> Scope: source-level review of the current build and validation entrypoints.

## 1. Archive build path

At the baseline commit, the `build-skills` script first built `hr-skills-ref` and then ran the archive builder. That was the old dependency path, not the current implementation.

The current root command `build-skills` invokes the `build-skills` script in `hr-skills-build`, which directly runs `bun src/server/build/build-skills.ts`. The archive builder imports `ROOT_DIR` from the local `packages/hr-skills-build/src/server/shared/root.ts` helper. It then reads the repository's `.distignore`, root `LICENSE` and `SKILL.md`, `docs/product/USER.md`, the complete `skills/` tree, and (for the `.skill` archive only) JSON files from `.claude-plugin/`.

The archive implementation itself performs ZIP encoding, CRC-32, DEFLATE compression, path normalization, and output writing. Its direct build-time needs are therefore much narrower than the full build package.

**Implemented:** repository-root resolution now lives in `packages/hr-skills-build/src/server/shared/root.ts`. The archive builder and build-package path constants import that local helper rather than importing `ROOT_DIR` from the broad `hr-skills-ref/server` entrypoint.

This removes the archive builder's direct dependency on the reference package for root-path lookup. The same local path helper is now used by the retained build/validation utilities and several optional metadata/documentation generators.

**Also implemented:** the `build-skills` package script now runs the archive builder directly; it no longer builds `hr-skills-ref` as an unnecessary prerequisite. The build package still uses `hr-skills-ref/server` for actual Agent Skills validation, so the workspace dependency remains justified until that validator is replaced or reduced.

Archive output contracts remain unchanged: ZIP contains the common skill content; `.skill` additionally includes Claude marketplace JSON metadata.

## 2. Validation path

The current `validate` command is not a small Agent Skills format validator. It combines several distinct policy layers:

### Core skill format checks

- Reads each `skills/hr-*/SKILL.md`.
- Calls `hr-skills-ref/server` validation for required file, YAML frontmatter, allowed frontmatter fields, skill name, description, and directory-name consistency.
- Checks additional repository-specific fields and rules such as `metadata.author`, `metadata.version`, required section headings, content length, line count, task/tip counts, prompt structure, and Markdown blank lines.
- Checks non-empty `content/`, `prompts/`, and `examples/` directories.
- Runs security-oriented content checks.

These checks can be retained, but they should be separated into:

- specification/format validation;
- repository authoring conventions;
- optional quality/security review.

This distinction matters because a reusable Agent Skills validator should not require every repository to use HR-specific section names or fixed task/prompt counts.

### Repository adapter and generated-data checks

Previously, the same command also required Claude marketplace metadata and a generated registry, recomputed registry staleness, and loaded relevance signals for related-skill warnings. Those checks have now been moved out of the default `validate` command.

**Implemented:** `bun run validate` now performs per-skill validation, root-router↔filesystem consistency, deterministic duplicate detection, semantic consistency warnings, and security checks. It no longer reads `.claude-plugin/marketplace.json` or `registry/skills.json`.

The new `bun run validate:integrations` command performs marketplace↔filesystem↔router checks, registry schema/staleness/relationship checks, and optional relevance-signal warnings. The CI validation workflow invokes both commands as separate steps. This preserves the repository's current integration checks while allowing core validation to run without those generated artifacts.

Two isolated router tests were added: one proves router validation succeeds in a temporary repository containing no marketplace manifest; the other checks missing and dangling router links. Both tests pass in GitHub Actions on Ubuntu and Windows.

## 3. Important coupling to resolve

| Current coupling | Why it blocks simplification | Required change before removal |
|---|---|---|
| Core `validateRouterConsistency()` used to read `.claude-plugin/marketplace.json` | Core router check required a Claude-specific manifest | **Resolved:** core router check compares only the root router and filesystem; marketplace check moved to `validate:integrations` |
| Core `validate.ts` used to invoke `validateRegistryConsistency()` | Skill validation required generated registry and classifier/search logic | **Resolved:** registry checks moved to `validate:integrations` |
| Integration validation loads relevance signals and builds the registry | Platform/recommendation checks depend on generated metadata and evaluation signals | **Resolved from core path:** both operations now run only in `validate:integrations`; consider making signal warnings a separately optional quality check later |
| `build-skills.ts` imported `ROOT_DIR` from `hr-skills-ref/server` | A simple archive build loaded the reference package for path discovery | **Resolved:** archive builder now imports the local `shared/root.ts` helper |
| `hr-skills-build/server` re-exports planner/runtime/search/service/evaluation | Consumers can pull a very broad server API into one package surface | Reduce exports after consumer/import tracing |

## 4. Tests and verification required for the refactor

Before removing any of these couplings, add or update tests to prove:

1. A repository with only `SKILL.md`, `skills/`, `LICENSE`, and the user guide can pass core format validation without a registry or marketplace manifest.
2. Router↔filesystem validation catches missing and dangling skill links independently of any platform manifest.
3. Marketplace validation fails only when the marketplace-specific check is explicitly run.
4. Registry validation fails only when the registry-specific check is explicitly run.
5. Optional quality checks can be run without changing the core validator's exit status.
6. `build-skills` produces valid ZIP and `.skill` files from a clean checkout and includes every skill's `SKILL.md`.
7. Removing the `hr-skills-ref` dependency from the archive builder does not change archive paths or contents.

## 5. Current decision

Implementation status:

- Core validation is separated from Claude marketplace and generated-registry checks.
- A dedicated `validate:integrations` command retains those checks for local use and CI.
- Archive root resolution no longer imports the reference package; archive building no longer builds that package first.
- All HR skill source files and platform artifacts are preserved.
- Focused router tests pass on Ubuntu and Windows. GitHub Actions also passes core/integration validation, typecheck, lint, Markdown checks, import audit, Knip, and clean-checkout archive building.

No source subsystem has been deleted in this audit. The next implementation step is to continue tracing package consumers before removing any packages or workflows.

## 6. CI verification record

The redesign's runtime and quality checks have been executed through [PR #299](https://github.com/tuanductran/hr-skills/pull/299), rather than inferred from source inspection:

- `bun run test`: Ubuntu and Windows pass.
- `bun run validate` and `bun run validate:integrations`: Ubuntu and Windows pass.
- `bun run typecheck`: Ubuntu and Windows pass.
- `bun run lint`, source import audit, Markdown lint, and Markdown link check: pass.
- Knip dependency audit: pass.
- Clean-checkout ZIP and `.skill` archive build: pass.

The verified source tree includes the formatting and import-order corrections made after the first lint run. The latest follow-up changes to this audit record and the tooling inventory are documentation-only.
