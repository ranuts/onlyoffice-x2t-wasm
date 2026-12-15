# Build OnlyOffice x2t for WebAssembly

## ranuts/onlyoffice-x2t-wasm Build & Release Workflow

This fork maintains the `x2t.wasm` build used by [ranuts/document](https://github.com/ranuts/document), forked from [cryptpad/onlyoffice-x2t-wasm](https://github.com/cryptpad/onlyoffice-x2t-wasm).

### CI & Release Workflow
Workflow: `.github/workflows/github-actions-release.yml` (runs on `ubuntu-latest`, takes ~35 minutes via Docker + Emscripten):
- **Manual `workflow_dispatch`**: builds `./build/x2t.zip` + `./build/x2t.zip.sha512` and uploads them as a GitHub Actions artifact.
- **Push tag `ranuts-v*` or `v*`** (e.g. `git tag ranuts-v9.3.2-1 && git push origin ranuts-v9.3.2-1`): builds and automatically publishes a GitHub Release with `x2t.zip` and `x2t.zip.sha512`.

### Process Changelogs
Record every code or CI change in [`docs/changelogs/`](docs/changelogs/README.md) (`YYYY-MM-DD-<short-english-slug>.md`) and register it in `docs/changelogs/README.md` following the same 6-section convention as `ranuts/document`.

---

## Modifications by CryptPad

This repository contains a modified copy of https://github.com/ONLYOFFICE/core.git in `/core`. These modifications are made to be able to compile `x2t` to WebAssembly.

## Build

This is a Dockerfile building OnlyOffice x2t in WebAssembly using emscripten.
Build it with:

``` shell
./build.sh
```

## Update to a new x2t version

This repository includes a clone of x2t in the `core` directory. You can pull a
new x2t release with:

``` shell
git subtree pull --prefix core https://github.com/ONLYOFFICE/core.git <TAG> --squash
```

Since the clone contains small changes there may be merge conflicts.

## See changes we made to https://github.com/ONLYOFFICE/core.git

``` shell
git fetch --depth=1 https://github.com/ONLYOFFICE/core.git v9.3.0.140
git diff FETCH_HEAD HEAD:core
```
