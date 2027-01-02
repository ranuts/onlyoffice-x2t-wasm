#!/usr/bin/env node
/**
 * Zero-dependency post-build regression gate for x2t.wasm.
 *
 * Extracts build/x2t.zip, verifies x2t.wasm.br matches x2t.wasm byte-for-byte,
 * and runs x2t.wasm + x2t.js against every Office/ODF fixture in tests/
 * (including tests/xml-id-list.odt) before CI uploads artifacts or cuts a release.
 *
 * Usage: node scripts/verify-x2t.mjs [path/to/x2t.zip]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import vm from 'node:vm';
import { brotliDecompressSync } from 'node:zlib';

const ROOT = resolve(import.meta.dirname, '..');
const zipPath = resolve(process.argv[2] ?? join(ROOT, 'build/x2t.zip'));
const testsDir = join(ROOT, 'tests');

const SUPPORTED_EXTS = new Set(['.odt', '.ods', '.odp', '.docx', '.xlsx', '.pptx']);

if (!existsSync(zipPath)) {
  console.error(`[verify-x2t] Archive not found: ${zipPath}`);
  process.exit(1);
}

const workDir = mkdtempSync(join(tmpdir(), 'verify-x2t-'));
try {
  execFileSync('unzip', ['-qo', zipPath, '-d', workDir], { stdio: 'inherit' });
  const wasmPath = join(workDir, 'x2t.wasm');
  const brPath = join(workDir, 'x2t.wasm.br');
  const jsPath = join(workDir, 'x2t.js');

  const wasmBinary = readFileSync(wasmPath);
  const brBytes = readFileSync(brPath);
  if (!brotliDecompressSync(brBytes).equals(wasmBinary)) {
    throw new Error('x2t.wasm.br does not decompress to x2t.wasm byte-for-byte');
  }
  const jsCode = readFileSync(jsPath, 'utf8');
  console.log(
    `[verify-x2t] Verified brotli integrity: x2t.wasm ${(wasmBinary.length / 1048576).toFixed(2)} MB, x2t.wasm.br ${(brBytes.length / 1048576).toFixed(2)} MB`,
  );

  const fixtures = readdirSync(testsDir)
    .filter((f) => SUPPORTED_EXTS.has(extname(f).toLowerCase()))
    .sort()
    .map((f) => join(testsDir, f));

  if (fixtures.length === 0) {
    throw new Error(`No supported fixtures found in ${testsDir}`);
  }

  let failed = 0;
  for (const fixture of fixtures) {
    const name = fixture.split('/').pop();
    const bytes = readFileSync(fixture);
    const result = await new Promise((resolvePromise) => {
      let settled = false;
      const done = (ok, info) => {
        if (settled) return;
        settled = true;
        resolvePromise({ ok, info });
      };
      const sandbox = {
        console: { log() {}, warn() {}, error() {} },
        TextDecoder,
        TextEncoder,
        WebAssembly,
        Uint8Array,
        Int8Array,
        Uint16Array,
        Int16Array,
        Uint32Array,
        Int32Array,
        Float32Array,
        Float64Array,
        BigInt64Array,
        BigUint64Array,
        ArrayBuffer,
        DataView,
        Math,
        Date,
        performance,
        setTimeout,
        clearTimeout,
        URL,
        Blob,
        crypto,
        process: undefined,
        Module: {
          wasmBinary,
          onAbort(what) {
            done(false, `ABORT: ${what}`);
          },
          printErr() {},
          onRuntimeInitialized() {
            try {
              const FS = sandbox.Module.FS;
              FS.mkdir('/working');
              FS.mkdir('/working/media');
              FS.writeFile(`/working/${name}`, bytes);
              const params =
                '<?xml version="1.0" encoding="utf-8"?>' +
                '<TaskQueueDataConvert>' +
                `<m_sFileFrom>/working/${name}</m_sFileFrom>` +
                '<m_sThemeDir>/working/themes</m_sThemeDir>' +
                '<m_sFileTo>/working/out.bin</m_sFileTo>' +
                '<m_bIsNoBase64>false</m_bIsNoBase64>' +
                '</TaskQueueDataConvert>';
              FS.writeFile('/working/params.xml', params);
              const rc = sandbox.Module.ccall('main1', 'number', ['string'], ['/working/params.xml']);
              const outSize = FS.analyzePath('/working/out.bin').exists ? FS.stat('/working/out.bin').size : 0;
              done(rc === 0 && outSize > 0, `rc=${rc}, out.bin=${outSize} bytes`);
            } catch (err) {
              done(false, `THROW: ${err?.message || err}`);
            }
          },
        },
      };
      sandbox.self = sandbox;
      sandbox.window = sandbox;
      sandbox.globalThis = sandbox;
      try {
        vm.runInNewContext(jsCode, sandbox, { filename: 'x2t.js' });
      } catch (err) {
        done(false, `BOOT: ${err?.message || err}`);
      }
    });
    console.log(`[verify-x2t] ${result.ok ? 'PASS' : 'FAIL'}  ${name.padEnd(28)} ${result.info}`);
    if (!result.ok) failed++;
  }

  if (failed > 0) {
    console.error(`[verify-x2t] ${failed}/${fixtures.length} fixture(s) failed.`);
    process.exit(1);
  }
  console.log(`[verify-x2t] All ${fixtures.length}/${fixtures.length} fixtures passed.`);
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
