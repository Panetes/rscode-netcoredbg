# Publishing a release

## Prepare the namespace once

Follow the [Open VSX publisher guide](https://github.com/eclipse-openvsx/openvsx/wiki/Publishing-Extensions). Sign in to Open VSX, connect an Eclipse account and review the publisher agreement. After accepting it, create an access token and store it in a credential manager.

Use Node.js 24 and run `npm ci --ignore-scripts`. Supply the token as `OVSX_PAT` in your local shell through your credential manager. Keep it out of source control, command arguments and logs.

Create the namespace only if it is available and you intend to administer it. Then verify your publishing access.

```sh
npx --no-install ovsx create-namespace panetes
npx --no-install ovsx verify-pat panetes
```

Namespace verification is a separate process described in the publisher guide.

## Build and release

1. Update the version in the manifest and lockfile, update the changelog and review the diff. For a debugger upgrade, update the pinned URL and digest, CI archive URL, notices, documentation and integration test together.
2. Run `npm test` and `npm run package`. Inspect the archive with `unzip -l *.vsix`. In a clean Apple Silicon RSCode profile, install the VSIX, approve the download, hit a breakpoint and run a compound launch twice. Check that the expected browser pages open once each.
3. Push the reviewed commit to main and check the build. When ready for a public GitHub release, tag that commit with the manifest version prefixed by `v` and push the tag. The workflow rejects mismatched versions. A matching tag creates a GitHub release with the tested VSIX and SHA256SUMS.
4. To publish to Open VSX, check out the release tag and download the exact GitHub release assets into a fresh directory. Run these commands from the repository root with `OVSX_PAT` supplied privately.

```sh
version=$(node -p "require('./package.json').version")
dest=$(mktemp -d)
gh release download "v$version" --dir "$dest" --pattern '*.vsix' --pattern SHA256SUMS
(cd "$dest" && shasum -a 256 -c SHA256SUMS)
npx --no-install ovsx verify-pat panetes
npm run publish:ovsx -- "$dest"/*.vsix
unset OVSX_PAT
```

Stop if any check fails. Confirm the new version and platform in the registry after publishing. The GitHub workflow never publishes to Open VSX.
