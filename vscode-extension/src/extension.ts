// vscode-extension/src/extension.ts
import * as vscode from 'vscode';
import { SpatialMapPanel } from './panel/SpatialMapPanel';

export function activate(context: vscode.ExtensionContext) {
  // 1. Register Open Spatial Map Command
  const openCommand = vscode.commands.registerCommand('neuron.openSpatialMap', () => {
    SpatialMapPanel.createOrShow(context.extensionUri);
  });

  // 2. Register Refresh Spatial Graph Command
  const refreshCommand = vscode.commands.registerCommand('neuron.refreshSpatialMap', () => {
    if (SpatialMapPanel.currentPanel) {
      SpatialMapPanel.currentPanel.scanAndSendGraph();
    } else {
      SpatialMapPanel.createOrShow(context.extensionUri);
    }
  });

  // 3. Register Webview Panel Serializer to restore the Spatial Map when VS Code restarts
  const serializer = vscode.window.registerWebviewPanelSerializer(
    SpatialMapPanel.viewType,
    {
      async deserializeWebviewPanel(webviewPanel: vscode.WebviewPanel, _state: any) {
        SpatialMapPanel.revive(webviewPanel, context.extensionUri);
      }
    }
  );

  context.subscriptions.push(openCommand, refreshCommand, serializer);
}

export function deactivate() {
  if (SpatialMapPanel.currentPanel) {
    SpatialMapPanel.currentPanel.dispose();
  }
}
