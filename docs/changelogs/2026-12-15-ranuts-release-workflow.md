# Fork x2t.wasm build pipeline into ranuts org

## Context

`ranuts/document` relied on precompiled `x2t.wasm` binaries produced externally by `cryptpad/onlyoffice-x2t-wasm`. To eliminate third-party precompiled binary dependency alongside `ranuts/sdkjs` and `ranuts/web-apps`, the x2t WASM build repo was forked under `ranuts`.

## Thinking and evaluation

| Option | Decision | Reason |
| --- | --- | --- |
| Keep pulling external `cryptpad/onlyoffice-x2t-wasm` binaries | Rejected | Leaves the converter WASM outside `ranuts` release control. |
| Fork `cryptpad/onlyoffice-x2t-wasm` to `ranuts/onlyoffice-x2t-wasm` and extend GitHub Actions | Chosen | Reuses proven Emscripten/Docker build script (~35 min on `ubuntu-latest`) with full `ranuts-v*` release control. |

## Approach

- Forked `cryptpad/onlyoffice-x2t-wasm` to `ranuts/onlyoffice-x2t-wasm`.
- Updated `.github/workflows/github-actions-release.yml` to support `ranuts-v*` tags, manual `workflow_dispatch`, 90-minute timeout, and GitHub Actions artifact upload (`x2t.zip`, `x2t.zip.sha512`).
- Documented the release workflow in `README.md` and enabled GitHub Actions on the fork.

## Problems and fixes

- No build errors encountered yet; Actions permissions were enabled explicitly after forking.

## Verification

- Verified `gh workflow enable github-actions-release.yml -R ranuts/onlyoffice-x2t-wasm` succeeded.
- Not verified yet: running a full ~35-minute Docker/Emscripten CI build on `ranuts/onlyoffice-x2t-wasm` (deferred until the next x2t upgrade or release tag).

## Leftovers

- Trigger an initial `workflow_dispatch` or `ranuts-v*` tag build when ready to cut the first `ranuts`-built `x2t.wasm` release and compare sha256 against the pinned binary in `ranuts/document`.
