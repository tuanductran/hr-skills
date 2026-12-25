# hr-skills-build

Build tooling for the HR Skills collection — validates `SKILL.md` files and syncs generated references.

## Scripts

```bash
# Validate all HR skill definitions
bun run validate

# Sync generated references
bun run sync

# Build the TypeScript package (tsdown)
bun run build

# Build distribution artifacts (dist/hr-skills.zip, dist/hr-skills.skill)
bun run build-skills

# Run tests for the package tooling
bun run test

# Type-check package source
bun run typecheck

# Watch mode — rebuilds on file changes (tsdown --watch)
bun run dev
```

Or run from the monorepo root:

```bash
bun run validate      # delegates to hr-skills-build
bun run sync          # delegates to hr-skills-build
bun run test          # runs workspace tests
bun run typecheck     # runs workspace type-checking
```

## What it does

### `validate`

Checks every `skills/hr-*/SKILL.md` for:

- Required frontmatter fields: `name`, `description`, `metadata.author`, `metadata.version`
- `name` matches directory name
- `description` is at least 50 characters
- Required sections: `## Supported tasks`, `## Key prompts`, `## Tips`
- Minimum content length of 1000 characters
- `SKILL.md` body length under 500 lines
- `metadata.author` exactly set to `Tuan Duc Tran`
- 8-12 supported task items
- 4-6 tip items
- Blank lines before lists for MD032 compliance

```text
Validating HR Skills...

  ✓ hr-recruiting
  ✓ hr-performance-management
  ...
  ✓ hr-employee-engagement

✓ All HR skills are valid
```

### `sync`

Discovers all `skills/hr-*` directories and rebuilds generated references in `.claude-plugin/marketplace.json`.

### Release metadata

`bun run sync` only regenerates skill-derived marketplace entries and the root router. It never changes versions. `bun run sync:release` (root command) first builds the `hr-skills-ref` workspace dependency, then runs the release metadata sync. It is reserved for the release workflow after `changeset version`; it copies the Changesets-versioned root package version into `plugin.json`, the marketplace top-level version, and every marketplace plugin entry. The explicit build makes this command safe to run from a clean checkout.

A tooling change that affects the contents of `dist/hr-skills.zip` or `dist/hr-skills.skill` is a repository-distribution change and must include a changeset for `hr-skills-monorepo`. Changes to the build tooling that do not affect shipped artifacts use `hr-skills-build`.

## Source

| Folder | Purpose |
|--------|---------|
| `src/client/shared/` | Browser-safe constants, parser, schemas, and shared types |
| `src/server/validation/` | Frontmatter/content/security validators, semantic duplicate detection |
| `src/server/registry/` | Builds the skill registry from `skills/hr-*` |
| `src/server/build/` | Zip packaging, marketplace sync, skill-matrix generation |
| `src/client/search/` | Browser-safe skill search and recommendations |
| `src/client/planner/` | Browser-safe intent-to-execution-plan generation |
| `src/client/runtime/` | Browser-safe workflow runtime |
| `src/server/evaluation/` | Scenario-based evaluation harness |
| `packages/hr-skills/` | Publishable `hr-skills` command-line package and executable |
| `src/server/` | Bun/Node server surface for filesystem-backed APIs |
| `src/client/` | Browser-safe client surface for planner, runtime, search, and pure shared APIs |

## Requirements

Runs with [Bun](https://bun.sh). Runtime dependencies (`valibot`, `yaml`, and the workspace's own `hr-skills-ref`) are installed via `bun install` at the repo root — see `package.json` for versions. Builds with [tsdown](https://tsdown.dev). Interactive command-line workflows live in the separate [`hr-skills`](../hr-skills) workspace package.
