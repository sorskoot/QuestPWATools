# Quest PWA Tools

Tools for creating Meta Quest PWAs using BubbleWrap.

## Features

This extension provides commands to easily run BubbleWrap CLI tools for Meta Quest PWA development without installing them in your project.

### Commands

- **Quest PWA: Init**: Runs `bubblewrap init` with the Meta Quest flag. Prompts for the Manifest URL.
- **Quest PWA: Build**: Runs `bubblewrap build` to generate the APK.
- **Quest PWA: Add Fingerprint**: Automatically finds the SHA256 fingerprint from your `android.keystore` using `keytool` and adds it to the BubbleWrap configuration.
- **Quest PWA: Scaffold Manifest**: Creates a basic `manifest.json` file for your PWA with standard fields and placeholders for icons.

## Requirements

- **Node.js**: The extension attempts to use `nvm` to switch to Node 21.0.0 if available.
- **Java Development Kit (JDK)**: `keytool` must be available in your system PATH for the fingerprint command.
- **BubbleWrap**: The extension uses `npx` to run the specific Meta Quest fork of BubbleWrap (`github:meta-quest/bubblewrap`).

### Bundling a specific BubbleWrap with the extension

If you want the extension to always use a bundled Meta fork of BubbleWrap (so it doesn't depend on workspace/global `bubblewrap` or `npx`), install the package into the extension itself and re-package the extension:

1. In the extension project root, add the Meta fork as a dependency. Example using the GitHub repo:

```bash
npm install --save https://github.com/meta-quest/bubblewrap
```

2. Rebuild the extension (`npm run compile`) and then package/publish the extension. When installed, the extension will prefer its own bundled `node_modules/.bin/bubblewrap`.

Notes:

- Bundling makes the extension self-contained but increases extension size.
- If the bundled CLI requires native components or complex environment, you may still need to ensure the target environment meets those requirements.

### Workspace settings file

You can store workspace-level settings in either `.vscode/bubblewrap.json` or `bubblewrap.json` at the workspace root. These settings override the extension configuration and allow team-wide defaults.

Example `.vscode/bubblewrap.json`:

```json
{
 "bubblewrapPath": "node_modules/.bin/bubblewrap",
 "manifestUrl": "https://hf-exp3.playkloud.com/manifest.json",
 "nodeVersion": "21.0.0"
}
```

- `bubblewrapPath`: optional path or executable name for the BubbleWrap CLI (overrides auto-detection).
- `manifestUrl`: optional default manifest URL used when running `Init`.
- `nodeVersion`: optional Node version string to prefer when attempting `nvm use`.

## Usage

1. Open your WebXR project in VS Code.
2. Open the Command Palette (`Ctrl+Shift+P`).
3. Type "Quest PWA" to see available commands.
4. Run **Quest PWA: Init** to initialize the project.
5. Run **Quest PWA: Build** to build the APK.
6. Run **Quest PWA: Add Fingerprint** if you need to add the keystore fingerprint.

## Extension Settings

This extension does not currently have any configurable settings.

## Known Issues

- Ensure `nvm` is available in your shell if you need to enforce Node 21.0.0.
- `keytool` must be in your PATH.

## Release Notes

### 0.0.1

Initial release with Init, Build, and Fingerprint commands.
