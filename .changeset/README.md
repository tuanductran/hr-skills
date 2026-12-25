# Changesets

This directory is used by [Changesets](https://github.com/changesets/changesets) to manage versioning and changelog generation for `hr-skills`.

## Workflow

### Adding a changeset (before merging a PR)

```bash
bun run changeset
```

Follow the interactive prompts to select the exact workspace package and bump type (major / minor / patch), then describe the user-visible outcome. Use `hr-skills-monorepo` for HR Skills content, Claude metadata, or any change to shipped distribution artifacts (including `dist/hr-skills.zip` and `dist/hr-skills.skill`); use `hr-skills` for the CLI and `hr-skills-ref` for its public API. Use `hr-skills-build` only for tooling changes that do not alter shipped artifacts. Private packages can be versioned without tags. Changesets may also include a dependent package in the same release plan when its internal dependency is versioned. Commit the generated `.md` file with the change.

### Releasing (maintainer only)

Do **not** run `bun run changeset version` locally and push straight to `main`.
`.github/workflows/release.yml` already does this for you on every push to
`main`: it runs `bun run validate`, then `changesets/action@v1`, which opens
(or updates) a `chore(release): version packages` pull request that
consumes pending changesets, calculates version bumps for selected packages
and eligible internal dependents, and updates `CHANGELOG.md`. The release script then runs
ordinary `sync` for source-derived catalog entries and `sync:release` to
copy the versioned root package into `plugin.json`, marketplace metadata,
and each marketplace plugin entry. CI then runs `bun run verify:release` after the dry-run, and the tag-triggered publish workflow runs the same check against the exact tagged commit before building the archives. Running `bun run changeset version` manually beforehand
consumes the changesets yourself, so the workflow has nothing left to put
in that PR.

```bash
# 1. Merge dev → main as usual. release.yml opens/updates the
#    "Version Packages" PR automatically — no local command needed.

# 2. Review and merge that PR (this lands the version bump + CHANGELOG.md).

# 3. Tag and push from the updated main — this is a maintainer action;
#    no workflow creates the git tag itself.
git pull
git tag "v$(bun -e 'console.log((await Bun.file("package.json").json()).version)')"
git push --tags

# 4. Pushing the tag triggers .github/workflows/publish.yml, which builds
#    dist/hr-skills.zip and dist/hr-skills.skill and creates the GitHub
#    Release from the tag automatically, using the matching CHANGELOG.md
#    section as its body and attaching both artifacts. No further manual
#    step is needed.
```

> No npm publish step — this repo is not published to npm. See
> [`docs/operations/release.md`](../docs/operations/release.md) for the full lifecycle,
> validation checklist, and rollback guidance.
