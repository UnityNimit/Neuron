// vscode-extension/src/panel/SpatialMapPanel.ts
import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { AstScanner } from '../scanner/AstScanner';
import { TopologyBuilder, SpatialGraphPayload } from '../scanner/TopologyBuilder';

export class SpatialMapPanel {
  public static readonly viewType = 'neuronSpatialMap';
  public static currentPanel: SpatialMapPanel | undefined;
  private readonly _panel: vscode.WebviewPanel;
  private readonly _extensionUri: vscode.Uri;
  private _disposables: vscode.Disposable[] = [];
  private _currentGraph: SpatialGraphPayload | null = null;
  private _scanVersion = 0;
  private _saveDebounceTimer: NodeJS.Timeout | null = null;

  public static createOrShow(extensionUri: vscode.Uri) {
    if (SpatialMapPanel.currentPanel) {
      SpatialMapPanel.currentPanel._panel.reveal(
        SpatialMapPanel.currentPanel._panel.viewColumn || vscode.ViewColumn.Beside
      );
      return;
    }

    const targetColumn = vscode.window.activeTextEditor
      ? vscode.ViewColumn.Beside
      : vscode.ViewColumn.One;

    const panel = vscode.window.createWebviewPanel(
      SpatialMapPanel.viewType,
      'Spatial Map',
      targetColumn,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [
          vscode.Uri.joinPath(extensionUri, 'dist', 'webview')
        ]
      }
    );

    panel.iconPath = vscode.Uri.joinPath(extensionUri, 'icon.png');
    SpatialMapPanel.currentPanel = new SpatialMapPanel(panel, extensionUri);
  }

  public static revive(panel: vscode.WebviewPanel, extensionUri: vscode.Uri) {
    panel.title = 'Spatial Map';
    panel.iconPath = vscode.Uri.joinPath(extensionUri, 'icon.png');
    panel.webview.options = {
      enableScripts: true,
      localResourceRoots: [
        vscode.Uri.joinPath(extensionUri, 'dist', 'webview')
      ]
    };
    SpatialMapPanel.currentPanel = new SpatialMapPanel(panel, extensionUri);
  }

  private constructor(panel: vscode.WebviewPanel, extensionUri: vscode.Uri) {
    this._panel = panel;
    this._extensionUri = extensionUri;

    this._updateHtml();

    this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

    this._panel.onDidChangeViewState(
      (e) => {
        if (e.webviewPanel.visible) {
          this._panel.webview.postMessage({ type: 'PANEL_VISIBLE' });
        }
      },
      null,
      this._disposables
    );

    this._panel.webview.onDidReceiveMessage(
      async (message) => {
        switch (message.command) {
          case 'READY': {
            if (vscode.window.activeTextEditor?.document) {
              this._panel.webview.postMessage({
                type: 'ACTIVE_FILE_CHANGED',
                filePath: vscode.window.activeTextEditor.document.uri.fsPath.replace(/\\/g, '/')
              });
            }
            await this.scanAndSendGraph();
            break;
          }
          case 'OPEN_SYMBOL': {
            await this.openSymbolInEditor(message.filePath, message.line || 1, message.col || 0);
            break;
          }
          case 'REFRESH_GRAPH': {
            await this.scanAndSendGraph();
            break;
          }
          case 'SAVE_SETTING': {
            const config = vscode.workspace.getConfiguration('neuron.spatial');
            if (message.key && message.value !== undefined) {
              await config.update(message.key, message.value, vscode.ConfigurationTarget.Global);
            }
            break;
          }
        }
      },
      null,
      this._disposables
    );

    // Debounced file-save watcher prevents redundant back-to-back scans
    vscode.workspace.onDidSaveTextDocument(
      (doc) => {
        if (doc.uri.fsPath.includes('node_modules') || doc.uri.fsPath.includes('.git')) {
          return;
        }
        if (this._saveDebounceTimer) {
          clearTimeout(this._saveDebounceTimer);
        }
        this._saveDebounceTimer = setTimeout(() => {
          this._saveDebounceTimer = null;
          this.scanAndSendGraph();
        }, 350);
      },
      null,
      this._disposables
    );

    vscode.window.onDidChangeActiveTextEditor(
      (editor) => {
        if (editor && editor.document) {
          const filePath = editor.document.uri.fsPath.replace(/\\/g, '/');
          this._panel.webview.postMessage({
            type: 'ACTIVE_FILE_CHANGED',
            filePath
          });
        }
      },
      null,
      this._disposables
    );
  }

  private postScanStatus(active: boolean, progress: number, detail: string) {
    try {
      this._panel.webview.postMessage({
        type: 'SCAN_STATUS',
        active,
        progress,
        detail
      });
    } catch {
      // ignore if panel already disposed
    }
  }

  public async scanAndSendGraph() {
    const myScanVersion = ++this._scanVersion;
    const folders = vscode.workspace.workspaceFolders;

    if (!folders || folders.length === 0) {
      this.postScanStatus(false, 100, '');
      this._panel.webview.postMessage({
        type: 'GRAPH_DATA',
        data: {
          nodes: [],
          edges: [],
          stats: { totalNodes: 0, totalFiles: 0, totalFunctions: 0, totalEdges: 0, totalLoc: 0 }
        }
      });
      return;
    }

    const rootPath = folders[0].uri.fsPath;

    try {
      this.postScanStatus(true, 6, 'Discovering workspace files...');

      const scanResult = await AstScanner.scanWorkspace(rootPath, (info) => {
        if (myScanVersion !== this._scanVersion) return;
        let pct = 10;
        if (info.phase === 'discovering') {
          pct = 12;
        } else if (info.phase === 'parsing') {
          const ratio = info.total > 0 ? info.current / info.total : 1;
          pct = Math.round(15 + ratio * 65); // 15% -> 80%
        }
        this.postScanStatus(true, pct, info.detail);
      });

      if (myScanVersion !== this._scanVersion) return;

      this.postScanStatus(true, 85, 'Computing topology & clusters...');
      await new Promise((r) => setTimeout(r, 0));
      if (myScanVersion !== this._scanVersion) return;

      const graphPayload = TopologyBuilder.buildGraph(scanResult);
      if (myScanVersion !== this._scanVersion) return;

      this._currentGraph = graphPayload;
      this.postScanStatus(true, 92, 'Initializing spatial simulation...');

      this._panel.webview.postMessage({
        type: 'GRAPH_DATA',
        data: graphPayload
      });
    } catch (err: any) {
      this.postScanStatus(false, 100, '');
      vscode.window.showErrorMessage(`Neuron Spatial Map error: ${err.message || err}`);
    }
  }

  private async openSymbolInEditor(filePath: string, line: number, col: number) {
    if (!filePath || !fs.existsSync(filePath)) {
      const folders = vscode.workspace.workspaceFolders;
      if (folders && folders.length > 0) {
        const candidate = path.join(folders[0].uri.fsPath, filePath);
        if (fs.existsSync(candidate)) {
          filePath = candidate;
        } else {
          return;
        }
      } else {
        return;
      }
    }

    try {
      const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(filePath));
      const targetLine = Math.max(0, line - 1);
      const targetCol = Math.max(0, col);
      const pos = new vscode.Position(targetLine, targetCol);
      const range = new vscode.Range(pos, pos);

      await vscode.window.showTextDocument(doc, {
        viewColumn: vscode.ViewColumn.One,
        preserveFocus: false,
        selection: range
      });
    } catch (err: any) {
      vscode.window.showErrorMessage(`Failed to open code file: ${err.message || err}`);
    }
  }

  private _updateHtml() {
    const webview = this._panel.webview;
    const webviewDist = vscode.Uri.joinPath(this._extensionUri, 'dist', 'webview');
    const baseUri = webview.asWebviewUri(webviewDist);

    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(webviewDist, 'assets', 'index.js'));
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(webviewDist, 'assets', 'index.css'));
    const cspSource = webview.cspSource;

    this._panel.webview.html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <base href="${baseUri}/">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${cspSource} 'unsafe-inline'; script-src ${cspSource} 'unsafe-inline' 'unsafe-eval'; worker-src ${cspSource} blob:; img-src ${cspSource} data: blob:; font-src ${cspSource}; connect-src ${cspSource} ws: http: https:;">
  <title>Spatial Map</title>
  <link rel="stylesheet" href="${styleUri}">
</head>
<body style="margin: 0; padding: 0; width: 100vw; height: 100vh; overflow: hidden; background-color: #121314; color: #cbd5e1;">
  <div id="root" style="width: 100%; height: 100%;"></div>
  <script type="module" src="${scriptUri}"></script>
</body>
</html>`;
  }

  public dispose() {
    if (this._saveDebounceTimer) {
      clearTimeout(this._saveDebounceTimer);
      this._saveDebounceTimer = null;
    }
    this._scanVersion++;
    SpatialMapPanel.currentPanel = undefined;
    this._panel.dispose();

    while (this._disposables.length) {
      const d = this._disposables.pop();
      if (d) {
        d.dispose();
      }
    }
  }
}
