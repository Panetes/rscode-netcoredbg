'use strict';

const { execFile } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { promisify } = require('node:util');

const release = '3.2.0-1092';
const archive = 'netcoredbg-osx-arm64.zip';
const url = `https://github.com/Samsung/netcoredbg/releases/download/${release}/${archive}`;
const sha256 = 'f4fa33b3ff874910cc184b4bb3b9c56d0abdf5c6521cee0b144d7c6e4a6e59ea';

async function installed(root) {
  const binary = path.join(root, release, 'netcoredbg');
  try {
    await fs.access(binary, fs.constants.X_OK);
    return binary;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

async function install(root, bytes) {
  if (createHash('sha256').update(bytes).digest('hex') !== sha256) {
    throw new Error('NetCoreDbg checksum mismatch. The archive was rejected.');
  }
  await fs.mkdir(root, { recursive: true, mode: 0o700 });
  const temp = await fs.mkdtemp(path.join(root, '.download-'));
  try {
    const zip = path.join(temp, archive);
    await fs.writeFile(zip, bytes);
    await promisify(execFile)('/usr/bin/unzip', ['-q', zip, 'netcoredbg/*', '-d', temp]);
    const folder = path.join(temp, 'netcoredbg');
    await fs.chmod(path.join(folder, 'netcoredbg'), 0o755);
    // Publish a complete directory atomically, even if another window finished first.
    try {
      await fs.rename(folder, path.join(root, release));
    } catch (error) {
      if (!['ENOTEMPTY', 'EEXIST'].includes(error.code) || !(await installed(root))) throw error;
    }
    return await installed(root);
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
}

async function ensureInstalled(root, confirm) {
  const existing = await installed(root);
  if (existing) return existing;
  if (!await confirm(release)) throw new Error('NetCoreDbg installation cancelled.');
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`NetCoreDbg download failed (HTTP ${response.status}).`);
  return install(root, Buffer.from(await response.arrayBuffer()));
}

module.exports = { ensureInstalled, install, installed };
