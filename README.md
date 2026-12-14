# NetCoreDbg for RSCode

Debug local .NET applications on Apple Silicon using [Samsung NetCoreDbg](https://github.com/Samsung/netcoredbg). Keep your existing `coreclr` launch configurations, build tasks and compound launches. The extension translates supported browser settings in memory and leaves your project files alone.

## Install

Use [RSCode](https://github.com/rokartur/rscode) on macOS with an ARM64 .NET SDK and a trusted local workspace. Check that `dotnet --info` reports an ARM64 runtime. If you use a custom installation, set `DOTNET_ROOT` before starting RSCode.

1. Download the `darwin-arm64` VSIX from [GitHub Releases](https://github.com/Panetes/rscode-netcoredbg/releases) or build it below.
2. Run **Extensions: Install from VSIX…** in RSCode and select the file. If you installed an earlier local build, remove `local.rscode-netcoredbg` first to avoid two adapters registering the same debug type.
3. Run **NetCoreDbg: Install Apple Silicon Debugger** or press **F5** with a local .NET launch selected. Approve the download when prompted.

The first installation downloads [NetCoreDbg 3.2.0-1092](https://github.com/Samsung/netcoredbg/releases/tag/3.2.0-1092) from Samsung's GitHub release, checks the archive's SHA-256 digest and extracts it using macOS `unzip`. The debugger stays in the extension's local storage. Subsequent launches work offline. No account or GitHub token is needed.

## Try it

Run `dotnet new console -n Demo -f net10.0`, open the Demo folder and run `dotnet build`. Put a breakpoint in `Program.cs`. If you have no launch configuration, save this as `.vscode/launch.json` and press **F5**.

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug Demo",
      "type": "netcoredbg",
      "request": "launch",
      "program": "${workspaceFolder}/bin/Debug/net10.0/Demo.dll",
      "cwd": "${workspaceFolder}"
    }
  ]
}
```

The explicit `netcoredbg` type works independently of the C# extension. For existing `coreclr` configurations, the extension redirects local launches that specify a program. Remote debugging, `pipeTransport`, `debugServer` and attach configurations are left alone. Prefer the compiled DLL over `dotnet run` so breakpoints target the application process.

### Open a browser when the server is ready

For ASP.NET Core, set the following properties on a launch configuration. The extension waits for the matching **Now listening on** message in debug output, then opens the URL in your default browser.

```json
{
  "env": { "ASPNETCORE_URLS": "http://localhost:5100" },
  "launchBrowser": {
    "enabled": true,
    "args": "http://localhost:5100/docs"
  }
}
```

The configuration accepts one HTTP or HTTPS URL on `localhost`, `127.0.0.1` or `[::1]`. The macOS `osx.args` override takes precedence. Browser commands are ignored. If your server uses a different origin in its logs, or logs are suppressed, configure an explicit `serverReadyAction` or enable hosting lifetime logs. An explicit action always takes precedence.

## Troubleshooting

- If a second launch reports a missing configuration provider method, quit RSCode completely and reopen it. The extension loads early to keep provider ordering stable across extension host restarts.
- If the debugger fails its integrity check, stop and check the upstream release before retrying. The expected digest is pinned in [install.js](./install.js).
- This is a community integration. Samsung describes macOS ARM64 support as community maintained. The initial release targets local Apple Silicon sessions only.

## Build

Use Node.js 24 and npm. There are no runtime npm dependencies.

```sh
npm ci --ignore-scripts
npm test
npm run package
```

The optional Apple Silicon installation test runs when `NETCOREDBG_TEST_ZIP` points to Samsung's pinned archive. CI runs it and uploads a VSIX with checksums. See the [publishing guide](./PUBLISHING.md) for release steps.

## License

[MIT](./LICENSE). See [third-party notices](./THIRD_PARTY_NOTICES.md) for the separately downloaded debugger.
