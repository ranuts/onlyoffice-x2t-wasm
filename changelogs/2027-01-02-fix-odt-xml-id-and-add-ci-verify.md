# 2027-01-02 — Fix ODT `xml:id` WASM indirect-call trap, `TextHyphen` build compatibility, and add post-build CI verification

## Context

Downstream `ranuts/document#384` reported `RuntimeError: indirect call signature mismatch` (V8: `function signature mismatch`) when opening real-world `.odt` documents exported by LibreOffice Writer. Root-cause analysis showed that **any** `xml:id="..."` attribute on an ODT element triggers `xmlFreeDoc` -> `xmlHashFree(doc->ids, (xmlHashDeallocator) xmlFreeID)`, where `libxml2` cast 1-argument destructors to the 2-argument `xmlHashDeallocator` function-pointer type (`void (*)(void *, xmlChar *)`). Under WebAssembly strict indirect-call type checking, this traps immediately.

Additionally, building from scratch on `ubuntu-latest` hit two build regressions (`build.sh` passing podman-only `--jobs 2` to `docker build`, and upstream `hunspell/hyphen` replacing fixed `HASH_SIZE` with dynamic `hashtab->size`), and CI previously uploaded `x2t.zip` without running any conversion smoke tests.

## Thinking and evaluation

| Option | Decision | Reason |
| --- | --- | --- |
| Fix `libxml2` `xmlHashDeallocator` wrappers in `valid.c` & `xmlreader.c`, link `StarMath2OOXML` in `OdfFormatLib`, fix `TextHyphen.cpp` & `build.sh`, and add zero-dependency `scripts/verify-x2t.mjs` CI gate | **Chosen** | Fixes the root cause in C/C++, keeps `fix/odt-xml-id-and-starmath` clean for upstreaming to `cryptpad/onlyoffice-x2t-wasm`, and ensures CI never publishes a broken `x2t.wasm`. |
| Rely on Emscripten `-sEMULATE_FUNCTION_POINTER_CASTS=1` alone | **Rejected** | Already enabled in `embuild.sh`, yet `libxml2`'s `xmlFreeID` cast still trapped under modern Clang/Emscripten Wasm builds. Proper 2-arg wrappers eliminate the undefined behavior completely. |

## Approach

- **`core/DesktopEditor/xml/libxml2/valid.c` (5 wrappers, 7 call sites) & `xmlreader.c` (1 wrapper, 1 call site)**: added `static void ...Entry(void *, xmlChar *name ATTRIBUTE_UNUSED)` wrappers matching `xmlHashDeallocator`.
- **`core/OdfFile/Projects/Linux/OdfFormatLib.pro`**: added `StarMath2OOXML/{cconversionsmtoooxml,conversionmathformula,cstarmathpars}.cpp` to both `core_release` and `core_debug` builds.
- **`core/DesktopEditor/fontengine/TextHyphen.cpp`**: guarded lines 172 and 187 with `#ifdef HASH_SIZE ... #else (int)hashtab->size #endif` for compatibility with upstream `hunspell/hyphen`.
- **`build.sh` & `embuild.sh`**: fixed `if docker ... elif podman ...` so podman-only `--jobs 2` is not passed to `docker build`; made `embuild.sh` job count configurable (`J_ARG="-j ${EMBUILD_JOBS:-4}"`).
- **`tests/xml-id-list.odt`**: added minimal ODT regression fixture containing `<text:p xml:id="p1">` and `<text:list xml:id="list1">`.
- **`scripts/verify-x2t.mjs` & `.github/workflows/github-actions-release.yml`**: added zero-dependency post-build verification gate checking brotli integrity and converting every Office/ODF fixture in `tests/` before uploading artifacts or creating a Release.

## Problems and fixes

- **`const xmlChar *` mismatch in `libxml2` wrappers**: older bundled `libxml2` typedefs `xmlHashDeallocator` as `void (*)(void *, xmlChar *)` (non-`const`); removed `const` from the 6 wrappers (`437273b3`).
- **`TextHyphen.cpp` `HASH_SIZE` undeclared**: upstream `hunspell/hyphen` switched to dynamic `hashtab->size`; added `#ifdef HASH_SIZE` fallback (`e6141601`).
- **`OdfFormatLib` `core_release` unity build**: `core_release` compiles `odf_converter.cpp` rather than the `core_debug` file list; added the 3 `StarMath2OOXML` sources to `core_release` (`b6164f2b`).

## Verification

- GitHub Actions run `53158909077` on `fix/odt-xml-id-and-starmath`: built cleanly (`x2t.wasm` 36.70 MB, `x2t.wasm.br` 6.56 MB).
- `node scripts/verify-x2t.mjs`: verified brotli integrity and passed 3/3 repo fixtures (`doc with webp image.docx`, `test1.xlsx`, `xml-id-list.odt`).
- Verified against 13 Apache Tika real-world `.odt` fixtures locally: 11/11 non-encrypted `xml:id`/styles/embedded `.odt` files passed (`rc=0`, non-empty `out.bin`), including previously crashing `testStyles.odt`.

## Leftovers

- Investigate `testODFwithOOo3.odt` StarMath formula `RuntimeError: memory access out of bounds` (progressed past the missing-symbol abort) in a follow-up fix.
- Open upstream PR from `fix/odt-xml-id-and-starmath` to `cryptpad/onlyoffice-x2t-wasm`.
