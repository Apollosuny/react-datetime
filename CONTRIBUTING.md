# Contributing to @apollosuny/react-datetime

Thank you for taking the time to contribute. This document covers everything you need to get started.

---

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Project Structure](#project-structure)
- [Tests](#tests)
- [Submitting Changes](#submitting-changes)
- [Dependencies](#dependencies)
- [Commit Convention](#commit-convention)
- [Releasing](#releasing)

---

## Code of Conduct

Be respectful. Harassment, discrimination, or personal attacks of any kind will not be tolerated.

---

## Getting Started

**Prerequisites**

- Node.js 20.19+
- [pnpm](https://pnpm.io) 10+

**Setup**

```bash
git clone https://github.com/apollosuny/react-datetime.git
cd react-datetime
pnpm install
```

**Verify everything works**

```bash
pnpm typecheck   # TypeScript — should produce no errors
pnpm test        # Vitest — the parser tests should pass
pnpm build       # tsup — dist/ should be populated
```

---

## Development Workflow

| Command | Description |
|---|---|
| `pnpm dev` | Run the demo in `demo/`, where every kind of field is on one page |
| `pnpm test` | Run the parser tests |
| `pnpm typecheck` | TypeScript check without emitting |
| `pnpm build` | Production build via tsup |
| `pnpm dev:site` | Run the landing page in `site/` locally |
| `pnpm build:site` | Build the landing page into `site-dist/`, as deployed to Vercel |

---

## Project Structure

```
src/
├── value.ts             # Local date and time strings: arithmetic, formatting, lengths
├── parse.ts             # What a person types → a value, or the reason it is refused
├── parse.test.ts
├── datetime-field.tsx   # <DateTimeField>: the input, its keys, and when a value is saved
├── date-range-field.tsx # <DateRangeField>: two fields in one frame sharing one panel
├── datetime-panel.tsx   # The popover: calendar, time list, presets
├── icons.tsx
└── style.css            # shadcn look, reads the app's tokens
```

Rules the code relies on:

1. `onChange` gets a complete valid value or `""`, never text that could not be read.
2. Focus stays in the input. The panel is pointer help, and its buttons are out of the tab order.
3. Values are plain local strings. Never build one through a `Date` in the local timezone.

---

## Tests

`src/parse.ts` turns text into the date that gets saved, and a mistake there is silent, so every form it reads or refuses has a case in `src/parse.test.ts`. There are no component tests: check UI changes in `pnpm dev`, in Chrome and Safari, with a mouse, the keyboard and a phone-sized screen.

---

## Submitting Changes

### Bug fixes

1. Open an issue describing the bug and reproduction steps before starting work (skip if trivial)
2. Fork the repository and create a branch: `fix/short-description`
3. For a parsing bug, add a case that fails before your fix and passes after
4. Submit a PR — link the issue with `Closes #123`

### New features

1. **Open an issue first** to discuss the feature before implementing
2. Implement it, with parser cases if it changes what can be typed
3. Update the relevant section of `README.md`
4. Submit a PR

### Pull request checklist

- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes
- [ ] Changes to what can be typed have a case in `src/parse.test.ts`
- [ ] UI changes were tried in `pnpm dev`
- [ ] `README.md` updated if public API changed
- [ ] PR title follows [commit convention](#commit-convention)

---

## Dependencies

`pnpm-workspace.yaml` applies two supply-chain guards to every install:

- `minimumReleaseAge`: pnpm only resolves versions published at least 7 days ago. Dependabot waits the same 7 days (`cooldown` in `.github/dependabot.yml`).
- `allowBuilds`: only `esbuild` may run an install script. Approve any other package explicitly, after reading what its script does.

Dependabot security updates skip the cooldown, so a fix released in the last 7 days can fail to resolve. Before overriding the guard for one package, confirm the advisory and check the release:

```bash
pnpm update <package> --config.minimumReleaseAge=0
```

---

## Commit Convention

This project follows [Conventional Commits](https://www.conventionalcommits.org):

```
<type>(<scope>): <short summary>
```

| Type | When to use |
|---|---|
| `feat` | New feature visible to consumers |
| `fix` | Bug fix |
| `perf` | Performance improvement |
| `refactor` | Internal change, no behaviour change |
| `test` | Tests only |
| `docs` | Documentation only |
| `chore` | Tooling, CI, deps |
| `build` | Build system changes |

**Examples**

```
feat(range): add presets
fix(parse): refuse 31/2
docs: add a time range example to README
chore: bump vitest to 3.3
```

Breaking changes — add `!` after type:

```
feat!: rename minuteStep to step
```

---

## Releasing

Releases are published manually from a maintainer's machine. Maintainers only:

1. Update `version` in `package.json` following [semver](https://semver.org)
2. Update `CHANGELOG.md`
3. Commit: `chore: release v0.2.0`, open a PR, and merge it into `main` once CI is green
4. From an up-to-date `main`, confirm you are logged in (`npm whoami`) and publish:
   ```bash
   npm publish --access public
   ```
   `prepublishOnly` rebuilds `dist/` before packing
5. Tag the release commit and push the tag:
   ```bash
   git tag v0.2.0
   git push origin v0.2.0
   ```
