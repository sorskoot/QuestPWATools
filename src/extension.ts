import * as vscode from 'vscode';
import { BubbleWrapRunner } from './bubblewrapRunner';

export function activate(context: vscode.ExtensionContext) {
    console.log(
        'Congratulations, your extension "quest-pwa-tools" is now active!'
    );

    const runner = new BubbleWrapRunner();

    context.subscriptions.push(
        vscode.commands.registerCommand('quest-pwa-tools.init', () => {
            runner.runInit();
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('quest-pwa-tools.build', () => {
            runner.runBuild();
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('quest-pwa-tools.fingerprint', () => {
            runner.runFingerprint();
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand(
            'quest-pwa-tools.scaffoldManifest',
            () => {
                runner.scaffoldManifest();
            }
        )
    );
}

export function deactivate() {}
