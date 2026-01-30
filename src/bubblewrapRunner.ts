import * as vscode from 'vscode';
import * as cp from 'child_process';
import * as util from 'util';
import * as fs from 'fs';
import * as path from 'path';

const exec = util.promisify(cp.exec);

export class BubbleWrapRunner {
    private terminal: vscode.Terminal | undefined;

    constructor() {}

    private getTerminal(): vscode.Terminal {
        if (!this.terminal || this.terminal.exitStatus) {
            this.terminal = vscode.window.createTerminal('BubbleWrap');
        }
        this.terminal.show();
        return this.terminal;
    }

    private ensureNodeVersion(terminal: vscode.Terminal) {
        // prefer workspace setting, fallback to 21.0.0
        let nodeVersion = '21.0.0';
        try {
            const ws = this.loadWorkspaceSettings();
            if (ws && ws.nodeVersion) nodeVersion = ws.nodeVersion;
        } catch {}

        terminal.sendText(
            `nvm use ${nodeVersion} || echo "nvm not found or version ${nodeVersion} not installed, using current node version"`
        );
    }

    private loadWorkspaceSettings(): any | null {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders || !workspaceFolders[0]) return null;
        const rootPath = workspaceFolders[0].uri.fsPath;
        const candidates = [
            path.join(rootPath, '.vscode', 'bubblewrap.json'),
            path.join(rootPath, 'bubblewrap.json'),
        ];
        for (const p of candidates) {
            try {
                if (fs.existsSync(p)) {
                    const txt = fs.readFileSync(p, 'utf8');
                    const parsed = JSON.parse(txt);
                    return parsed;
                }
            } catch (e: any) {
                vscode.window.showErrorMessage(
                    `Error reading workspace settings ${p}: ${e.message}`
                );
                return null;
            }
        }
        return null;
    }

    private async getBubblewrapCommand(): Promise<string> {
        // 1) workspace JSON override
        try {
            const ws = this.loadWorkspaceSettings();
            if (ws && ws.bubblewrapPath && ws.bubblewrapPath.length > 0)
                return ws.bubblewrapPath;
        } catch {}

        // 2) extension-bundled binary (when extension packaged with node_modules)
        try {
            const extBundled = path.join(
                __dirname,
                '..',
                'node_modules',
                '.bin',
                'bubblewrap'
            );
            const extBundledCmd = path.join(
                __dirname,
                '..',
                'node_modules',
                '.bin',
                'bubblewrap.cmd'
            );
            if (fs.existsSync(extBundled)) return `"${extBundled}"`;
            if (fs.existsSync(extBundledCmd)) return `"${extBundledCmd}"`;
        } catch {}

        // 3) workspace setting in VS Code configuration
        try {
            const configured = vscode.workspace
                .getConfiguration('questPwaTools')
                .get<string>('bubblewrapPath');
            if (configured && configured.length > 0) return configured;
        } catch {}

        // 4) workspace-local node_modules/.bin
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (workspaceFolders && workspaceFolders[0]) {
            const rootPath = workspaceFolders[0].uri.fsPath;
            const localBin = path.join(
                rootPath,
                'node_modules',
                '.bin',
                'bubblewrap'
            );
            const localBinCmd = path.join(
                rootPath,
                'node_modules',
                '.bin',
                'bubblewrap.cmd'
            );
            if (fs.existsSync(localBin)) return `"${localBin}"`;
            if (fs.existsSync(localBinCmd)) return `"${localBinCmd}"`;
        }

        // 5) global bubblewrap on PATH
        try {
            const checkCmd =
                process.platform === 'win32'
                    ? 'where bubblewrap'
                    : 'which bubblewrap';
            await exec(checkCmd);
            return 'bubblewrap';
        } catch {
            // 6) fallback to npx install from GitHub
            return 'npx --yes --package https://github.com/meta-quest/bubblewrap bubblewrap';
        }
    }

    public async runInit() {
        const ws = this.loadWorkspaceSettings();
        const defaultManifest = ws && ws.manifestUrl ? ws.manifestUrl : '';
        const manifestUrl = await vscode.window.showInputBox({
            prompt: 'Enter the Manifest URL',
            placeHolder: 'https://example.com/manifest.json',
            value: defaultManifest,
        });

        if (!manifestUrl) return;

        const terminal = this.getTerminal();
        this.ensureNodeVersion(terminal);
        const bwCmd = await this.getBubblewrapCommand();
        const apkDirectory = 'apk';
        terminal.sendText(
            `${bwCmd} init --manifest=${manifestUrl} --metaquest --directory=${apkDirectory}`
        );
    }

    public async runBuild() {
        const terminal = this.getTerminal();
        this.ensureNodeVersion(terminal);
        const bwCmd = await this.getBubblewrapCommand();
        terminal.sendText(`${bwCmd} build`);
    }

    public async runFingerprint() {
        try {
            const ws = this.loadWorkspaceSettings();
            const workspaceFolders = vscode.workspace.workspaceFolders;
            if (!workspaceFolders) {
                vscode.window.showErrorMessage('No workspace folder open');
                return;
            }
            const root = workspaceFolders[0].uri.fsPath;

            const defaultKeystore =
                ws && ws.keystorePath ? ws.keystorePath : './android.keystore';
            const keystore = await vscode.window.showInputBox({
                prompt: 'Path to keystore file',
                placeHolder: './android.keystore',
                value: defaultKeystore,
            });
            if (!keystore) return;

            const defaultAlias = ws && ws.keyAlias ? ws.keyAlias : '';
            const alias = await vscode.window.showInputBox({
                prompt: 'Key alias',
                placeHolder: '<key-alias>',
                value: defaultAlias,
            });
            if (!alias) return;

            const keypass = await vscode.window.showInputBox({
                prompt: 'Key password',
                password: true,
            });
            if (keypass === undefined) return;

            const storepass = await vscode.window.showInputBox({
                prompt: 'Store password',
                password: true,
            });
            if (storepass === undefined) return;

            const keytoolExec = (ws && ws.keytoolPath) || 'keytool';

            vscode.window.showInformationMessage(
                'Running keytool to find SHA256 fingerprint...'
            );

            const keytoolCmd = `${keytoolExec} -list -v -keystore "${keystore}" -alias "${alias}" -keypass ${keypass} -storepass ${storepass}`;

            let stdout = '';
            try {
                const res = await exec(keytoolCmd, { cwd: root });
                stdout = res.stdout || '';
            } catch (e: any) {
                stdout = e.stdout || e.message || '';
            }

            let match = stdout.match(/SHA256:\s*([A-Fa-f0-9:]{2,})/);
            if (!match) match = stdout.match(/sha256:\s*([A-Fa-f0-9:]{2,})/i);

            if (!match || !match[1]) {
                vscode.window.showErrorMessage(
                    'Could not find SHA256 fingerprint in keytool output. See output for details.'
                );
                const outputChannel =
                    vscode.window.createOutputChannel('BubbleWrap Keytool');
                outputChannel.append(stdout || 'No output from keytool');
                outputChannel.show();
                return;
            }

            let fingerprint = match[1];
            const confirmed = await vscode.window.showInputBox({
                prompt: 'Confirm or edit the SHA256 fingerprint to add',
                value: fingerprint,
            });
            if (!confirmed) return;
            fingerprint = confirmed;

            const defaultWellKnown = (ws && ws.wellKnownPath) || '.well-known';
            const wellKnownRel = await vscode.window.showInputBox({
                prompt: 'Directory to place assetlinks.json (relative to workspace)',
                value: defaultWellKnown,
            });
            if (!wellKnownRel) return;
            const assetDir = path.isAbsolute(wellKnownRel)
                ? wellKnownRel
                : path.join(root, wellKnownRel);
            if (!fs.existsSync(assetDir))
                fs.mkdirSync(assetDir, { recursive: true });

            const terminal = this.getTerminal();
            this.ensureNodeVersion(terminal);
            const bwCmd = await this.getBubblewrapCommand();

            terminal.sendText(
                `cd "${assetDir}" && ${bwCmd} fingerprint add ${fingerprint}`
            );
            vscode.window.showInformationMessage(
                `Adding fingerprint and generating assetlinks.json in ${assetDir}`
            );
        } catch (error: any) {
            vscode.window.showErrorMessage(
                `Error running fingerprint flow: ${error.message}`
            );
        }
    }

    public async scaffoldManifest() {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders) {
            vscode.window.showErrorMessage('No workspace folder open');
            return;
        }
        const rootPath = workspaceFolders[0].uri.fsPath;
        const manifestPath = path.join(rootPath, 'manifest.json');

        if (fs.existsSync(manifestPath)) {
            const overwrite = await vscode.window.showWarningMessage(
                'manifest.json already exists. Do you want to overwrite it?',
                'Yes',
                'No'
            );
            if (overwrite !== 'Yes') return;
        }

        const appName = await vscode.window.showInputBox({
            prompt: 'Enter the App Name',
            placeHolder: 'My WebXR App',
            value: 'My WebXR App',
        });
        if (!appName) return;

        const shortName = await vscode.window.showInputBox({
            prompt: 'Enter the Short Name',
            placeHolder: 'WebApp',
            value: appName.substring(0, 12),
        });

        const description = await vscode.window.showInputBox({
            prompt: 'Enter the Description',
            placeHolder: 'A cool WebXR experience',
            value: 'A cool WebXR experience',
        });

        const manifestContent: any = {
            name: appName,
            short_name: shortName,
            description: description,
            start_url: '/',
            display: 'standalone',
            background_color: '#ffffff',
            theme_color: '#000000',
            icons: [
                { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            ],
            categories: ['games', 'entertainment'],
            orientation: 'landscape',
        };

        try {
            fs.writeFileSync(
                manifestPath,
                JSON.stringify(manifestContent, null, 2)
            );
            vscode.window.showInformationMessage(
                'manifest.json created successfully!'
            );
            const doc = await vscode.workspace.openTextDocument(manifestPath);
            await vscode.window.showTextDocument(doc);
        } catch (error: any) {
            vscode.window.showErrorMessage(
                `Error creating manifest.json: ${error.message}`
            );
        }
    }
}
