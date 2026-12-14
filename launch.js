'use strict';

function browserAction(browser) {
  if (browser?.enabled !== true) return;
  const args = browser.osx?.args ?? browser.args;
  const target = Array.isArray(args) && args.length === 1 ? args[0] : args;
  if (typeof target !== 'string' || !/^https?:\/\//i.test(target)) return;
  let url;
  try { url = new URL(target); } catch { return; }
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.username || url.password || url.href.includes('%s')) return;

  // Match only the listener for this launch, even when two servers start together.
  const origin = url.origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return {
    action: 'openExternally',
    pattern: '\\bNow listening on:\\s+' + origin + '(?=[/\\s]|$)',
    uriFormat: url.href
  };
}

function resolveDebugConfiguration(folder, config) {
  if (config.type !== 'coreclr' || config.request !== 'launch' || !config.program ||
      config.pipeTransport || config.debugServer != null ||
      (folder && folder.uri.scheme !== 'file')) return config;

  const launch = { ...config, type: 'netcoredbg' };
  const action = launch.serverReadyAction ?? browserAction(launch.launchBrowser);
  if (action) launch.serverReadyAction = action;
  delete launch.launchBrowser;
  return launch;
}

module.exports = { resolveDebugConfiguration };
