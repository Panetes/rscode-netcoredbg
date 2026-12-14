'use strict';

const vscode = require('vscode');
const path = require('node:path');
const { existsSync } = require('node:fs');
const { resolveDebugConfiguration } = require('./launch');
const { ensureInstalled } = require('./install');

async function confirmDownload(version) {
  const answer = await vscode.window.showInformationMessage(
    `Download Samsung NetCoreDbg ${version} for Apple Silicon from GitHub?`,
    { modal: true, detail: 'The extension checks the SHA-256 digest before extracting the debugger into its local storage.' },
    'Download'
  );
  return answer === 'Download';
}

function activate(context) {
  if (process.platform !== 'darwin' || process.arch !== 'arm64' || vscode.env.remoteName) return;
  // A compound launch can start several adapters at once. Share one download and
  // let the user retry after a cancellation or network failure.
  let pending;
  function debuggerPath() {
    if (!pending) {
      pending = ensureInstalled(context.globalStorageUri.fsPath, confirmDownload)
        .finally(() => { pending = undefined; });
    }
    return pending;
  }

  context.subscriptions.push(vscode.commands.registerCommand('rscode-netcoredbg.install', async () => {
    await debuggerPath();
    vscode.window.showInformationMessage('NetCoreDbg is installed.');
  }));

  // Load after debug-server-ready at startup to keep provider ordering stable
  // when RSCode 1.150 restarts its extension host.
  context.subscriptions.push(vscode.debug.registerDebugConfigurationProvider('coreclr', {
    resolveDebugConfiguration,
    resolveDebugConfigurationWithSubstitutedVariables(_folder, config) { return config; }
  }));

  context.subscriptions.push(vscode.debug.registerDebugAdapterDescriptorFactory('netcoredbg', {
    async createDebugAdapterDescriptor() {
      const binary = await debuggerPath();
      const root = process.env.DOTNET_ROOT ||
        ['/usr/local/share/dotnet', '/opt/homebrew/opt/dotnet/libexec'].find(dir => existsSync(path.join(dir, 'dotnet')));
      const env = root ? { DOTNET_ROOT: root, PATH: [root, process.env.PATH].filter(Boolean).join(path.delimiter) } : {};
      return new vscode.DebugAdapterExecutable(binary, ['--interpreter=vscode'], { env });
    }
  }));
}

module.exports = { activate };
