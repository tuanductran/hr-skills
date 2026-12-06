---
name: turbo
description: "Repository guidance for using Turborepo to orchestrate workspace tasks, builds, validation, testing, and development workflows within the hr-skills monorepo."
metadata:
  author: Tuan Duc Tran
  version: "1.2.0"
---

# Turborepo

This skill explains how Turborepo is used throughout the **hr-skills** monorepo. It covers workspace orchestration, task execution, caching, package filtering, and development workflows.

Turborepo can coordinate tasks across configured workspaces while Bun provides the runtime and package management. The root build, test, and typecheck aliases deliberately select only the retained build package and its workspace dependencies.

## Supported tasks

- Explain how Turborepo is used within this repository
- Run workspace tasks from the repository root
- Build the retained hr-skills-build package and its workspace dependencies
- Validate core HR skills and root-router consistency; run platform integration validation separately
- Synchronize generated repository artifacts
- Generate the skill maturity matrix
- Run tests and TypeScript type checking for the retained build package and its dependencies
- Execute filtered workspace tasks
- Recommend efficient development workflows
- Explain Turborepo caching behavior
- Generate CI workflows using Turborepo

## Repository usage

This repository uses Turborepo to orchestrate workspace tasks.

Current pipeline tasks include:

- build
- dev
- test
- typecheck
- validate
- validate:integrations
- sync
- matrix

Repository scripts invoke Turborepo from the workspace root while package-level scripts provide the implementation.

## Workspace orchestration

Workspace packages define their own scripts.

Examples include:

- `packages/hr-skills-build`
- `packages/hr-skills-ref`

Turborepo automatically coordinates task execution, dependency ordering, and caching across these packages.

## Common commands

Build the retained build package and its workspace dependencies.

```bash
bun run build
```

Run development tasks.

```bash
bun run dev
```

Run core skill and root-router validation.

```bash
bun run validate
```

Run platform integration validation (marketplace, registry, and relevance signals).

```bash
bun run validate:integrations
```

Synchronize repository metadata.

```bash
bun run sync
```

Generate the skill maturity matrix.

```bash
bun run matrix
```

Generate the machine-readable skill registry.

```bash
bun run registry
```

Generate usage-informed relevance signals from evaluation golden fixtures.

```bash
bun run signals
```

Search the generated registry by text or domain.

```bash
bun run discover "<query>"
```

Get related-skill recommendations for a skill ID.

```bash
bun run recommend <skill-id>
```

Generate an execution plan for a user intent.

```bash
bun run plan "<intent>"
```

Generate a plan and run it through the workflow runtime.

```bash
bun run execute "<intent>"
```

Run the evaluation framework against `eval/datasets`.

```bash
bun run evaluate
```

Test the retained build package and its workspace dependencies.

```bash
bun run test
```

Typecheck `hr-skills-build` and its workspace dependencies.

```bash
bun run typecheck
```

Execute a task directly with Turborepo.

```bash
turbo run build
```

Run a task for a single package.

```bash
turbo run build --filter=hr-skills-ref
```

Run core validation for the build package only.

```bash
turbo run validate --filter=hr-skills-build
```

Run platform integration validation for the build package only.

```bash
turbo run validate:integrations --filter=hr-skills-build
```

## Key prompts

### Repository workflows

- "Explain how Turborepo is used in this repository."
- "Describe the workspace task pipeline."
- "Explain how Bun and Turborepo work together."
- "List the repository tasks managed by Turborepo."

### Development

- "Build the retained build package and its workspace dependencies."
- "Run validation for the repository."
- "Synchronize generated repository artifacts."
- "Run tests for the retained build package and its workspace dependencies."

### Filtering

- "Run a task for a single workspace package."
- "Explain how `--filter` works."
- "Recommend the correct package filter."
- "Generate filtered Turborepo commands."

### CI

- "Generate a Turborepo CI workflow."
- "Recommend a validation pipeline."
- "Explain Turborepo caching."
- "Optimize workspace builds for CI."

## Pipeline overview

Current repository tasks include:

| Task | Purpose |
|------|---------|
| `build` | Build packages selected by the active task filter |
| `dev` | Run development tasks |
| `test` | Run tests for packages selected by the active task filter |
| `typecheck` | Typecheck packages selected by the active task filter |
| `validate` | Validate core skill content and root-router consistency |
| `validate:integrations` | Validate marketplace, generated registry, and relevance-signal integrations |
| `sync` | Synchronize generated repository artifacts |
| `matrix` | Generate `docs/engineering/skill-matrix.md` skill maturity snapshot |
| `registry` | Generate the machine-readable skill registry (`registry/skills.json`) |
| `signals` | Generate usage-informed relevance signals from evaluation golden fixtures |
| `discover` | Search the generated registry by text or domain |
| `recommend` | Get related-skill recommendations for a skill ID |
| `plan` | Generate an execution plan for a user intent |
| `execute` | Generate a plan and run it through the workflow runtime |
| `evaluate` | Run the evaluation framework against `eval/datasets` |

## Examples

Build the retained build package and its workspace dependencies.

```bash
bun run build
```

Validate the repository.

```bash
bun run validate
```

Synchronize generated files.

```bash
bun run sync
```

Generate the skill maturity matrix.

```bash
bun run matrix
```

Build only one package.

```bash
turbo run build --filter=hr-skills-ref
```

Run validation only for the build package.

```bash
turbo run validate --filter=hr-skills-build
```

## CI recommendations

A typical validation workflow for the retained build core is:

```bash
bun install --frozen-lockfile
bun run validate
bun run validate:integrations
bun run typecheck
bun run test
bun run build
bun run build-skills
```

The root `build`, `test`, and `typecheck` scripts are scoped to `hr-skills-build` and its workspace dependencies; they do not imply that every app, playground, or package is checked.

Use Turborepo caching to avoid rebuilding unchanged packages.

Tasks such as `sync` and `matrix` intentionally disable caching because they
always operate on the latest repository state and write files as a side
effect. `validate` is cacheable (it only depends on `^build`) — a repeat run
with no source changes replays cached results instead of re-validating.

## Tips

- Execute workspace tasks from the repository root.
- Prefer repository scripts (`bun run ...`) over invoking package scripts directly.
- Use `--filter` during development to reduce execution time.
- Let Turborepo determine task execution order.
- Keep task outputs deterministic to maximize cache effectiveness.

## Common issues

- Running package scripts directly instead of using repository commands.
- Forgetting to use `--filter` for package-specific development.
- Expecting cached results from tasks that explicitly disable caching.
- Running Turborepo outside the repository root.
- Defining inconsistent task names across workspace packages.

## Best practices

- Use repository scripts for everyday development.
- Reserve direct `turbo run` commands for advanced workflows.
- Keep task names consistent across every workspace package.
- Enable caching only for deterministic tasks.
- Use package filters to shorten development feedback loops.
- Allow Turborepo to manage workspace execution and dependency ordering.
