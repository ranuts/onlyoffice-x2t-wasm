# AGENTS.md

Working agreement for coding agents (and humans) in `ranuts/onlyoffice-x2t-wasm`.
`CLAUDE.md` is a symlink to this file. Edit this one.

## What this repository is

- Thin-fork of `cryptpad/onlyoffice-x2t-wasm` building the `x2t.wasm` + `x2t.js` converter bundle consumed by `ranuts/document`.
- **Upstream**: `cryptpad/onlyoffice-x2t-wasm`
- **Default branch**: `main`
- **Build & release**: `.github/workflows/github-actions-release.yml` compiles `x2t.wasm` via Docker/Emscripten and publishes `x2t.zip` + `SHA256SUMS.txt` on tag push (`ranuts-v*`) or `workflow_dispatch`.
- **Downstream consumer**: Downstream sync compresses `x2t.wasm` with `brotli -q 11` into `ranuts/document/public/sdkjs/common/wasm/x2t/x2t.wasm.br` and updates pinned hashes in `test/unit/vendor-contract.test.ts`.

## Thin-fork & upstream PR boundary

- Keep fork-only governance files (`AGENTS.md`, `CLAUDE.md`, `changelogs/`, `.github/workflows/changelog-guard.yml`, and `ranuts`-specific release workflows) on the fork's default branch (`main`).
- When preparing a bug fix intended for an upstream PR to `cryptpad/onlyoffice-x2t-wasm`, branch from an upstream-clean commit (or cherry-pick only the pure code/test fix commits) so the upstream PR contains zero fork governance files.
- Prefer minimal, well-scoped patches over sweeping refactors so rebasing onto future upstream releases stays cheap.

## Changelogs required (exhaustive / 事无巨细)

Every meaningful code, build, or workflow PR targeting `main` must include:

1. A detailed process log at `changelogs/YYYY-MM-DD-<short-english-slug>.md` with all six required sections (`## Context`, `## Thinking and evaluation`, `## Approach`, `## Problems and fixes`, `## Verification`, `## Leftovers`).
2. A matching index row in `changelogs/README.md`.

Enforced automatically by `.github/workflows/changelog-guard.yml` (escape hatch for trivial follow-ups: apply the `skip-changelog` PR label).

## Public-repo hygiene & privacy boundary

- This repository is **Public**.
- Never commit secrets, tokens, private keys, personal emails, private domains, or local machine absolute paths (`/Users/<name>/...`) in code, docs, or `changelogs/` — use generic placeholders (`/Users/me/...`).
- All GitHub Actions workflows must declare explicit least-privilege `permissions:`.
