'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { ensureInstalled, installed } = require('../install');

async function storage(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'netcoredbg-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  return root;
}

test('cancelling does not contact GitHub or install files', async t => {
  const root = await storage(t);
  const fetch = t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected network access'));
  await assert.rejects(ensureInstalled(root, async () => false), /cancelled/);
  assert.equal(fetch.mock.callCount(), 0);
  assert.deepEqual(await fs.readdir(root), []);
});

test('rejects failed downloads and corrupt bytes before extraction', async t => {
  const root = await storage(t);
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));
  await assert.rejects(ensureInstalled(root, async () => true), /503/);
  globalThis.fetch.mock.mockImplementation(async () => new Response('corrupt'));
  await assert.rejects(ensureInstalled(root, async () => true), /checksum mismatch/);
  assert.equal(await installed(root), undefined);
  assert.deepEqual(await fs.readdir(root), []);
});

test('installs the pinned release on Apple Silicon and reuses it offline', {
  skip: process.platform !== 'darwin' || process.arch !== 'arm64' || !process.env.NETCOREDBG_TEST_ZIP
}, async t => {
  const root = await storage(t);
  const bytes = await fs.readFile(process.env.NETCOREDBG_TEST_ZIP);
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(bytes));
  const binary = await ensureInstalled(root, async () => true);
  assert.match(execFileSync(binary, ['--version'], { encoding: 'utf8' }), /3\.2\.0/);
  assert.equal(await ensureInstalled(root, () => assert.fail('unexpected prompt')), binary);
  assert.equal(fetch.mock.callCount(), 1);
});
