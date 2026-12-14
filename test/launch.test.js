'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveDebugConfiguration: resolve } = require('../launch');

const base = Object.freeze({
  type: 'coreclr', request: 'launch', program: '${workspaceFolder}/app.dll',
  env: { ASPNETCORE_ENVIRONMENT: 'Development' }, preLaunchTask: 'build'
});

test('routes local launches once and preserves tasks and environment', () => {
  const result = resolve({ uri: { scheme: 'file' } }, base);
  assert.deepEqual(result, { ...base, type: 'netcoredbg' });
  assert.equal(resolve(null, result), result);
});

test('leaves attach, remote, server and other debugger configurations alone', () => {
  for (const options of [{ request: 'attach' }, { pipeTransport: {} }, { debugServer: 1234 },
    { type: 'node' }, { program: undefined }]) {
    const config = { ...base, ...options };
    assert.equal(resolve(null, config), config);
  }
  assert.equal(resolve({ uri: { scheme: 'vscode-remote' } }, base), base);
});

test('repeated compound launches keep browser actions isolated by origin', () => {
  const urls = ['http://localhost:5100/docs', 'http://localhost:5101/api/'];
  for (const url of [...urls, ...urls]) {
    const config = { ...base, launchBrowser: { enabled: true, args: url, osx: { command: 'open' } } };
    const result = resolve(null, config);
    const action = result.serverReadyAction;
    assert.equal(action.action, 'openExternally');
    assert.equal(action.uriFormat, url);
    const pattern = new RegExp(action.pattern);
    const origin = new URL(url).origin;
    assert.match('Now listening on: ' + origin, pattern);
    assert.doesNotMatch('Now listening on: ' + origin + '0', pattern);
    assert.doesNotMatch('Now listening on: ' + new URL(urls.find(u => u !== url)).origin, pattern);
    assert.equal(result.launchBrowser, undefined);
    assert.equal(config.launchBrowser.args, url);
  }
});

test('prefers explicit serverReadyAction and honors a macOS URL override', () => {
  const browser = { enabled: true, args: 'http://localhost:5100', osx: { args: ['https://[::1]:7001/'] } };
  const config = { ...base, launchBrowser: browser };
  assert.equal(resolve(null, config).serverReadyAction.uriFormat, 'https://[::1]:7001/');
  const explicit = { action: 'openExternally', uriFormat: 'http://localhost:5100/health' };
  assert.equal(resolve(null, { ...config, serverReadyAction: explicit }).serverReadyAction, explicit);
});

test('rejects commands, nonlocal destinations, credentials and disabled actions', () => {
  for (const args of ['open https://localhost/', 'file:///etc/hosts', 'https://example.org',
    'http://localhost@evil.example', 'http://user@localhost/', 'http://localhost/%s', ['one', 'two']]) {
    assert.equal(resolve(null, { ...base, launchBrowser: { enabled: true, args } }).serverReadyAction, undefined);
  }
  assert.equal(resolve(null, { ...base, launchBrowser: { enabled: false, args: 'http://localhost/' } }).serverReadyAction, undefined);
});
