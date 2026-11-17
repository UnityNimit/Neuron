// vscode-extension/src/scanner/TopologyBuilder.ts
import * as path from 'path';
import { ScanResult, RawFile } from './AstScanner';

export interface SpatialNode {
  id: string;
  name: string;
  tier: number; // 0: folder, 1: file, 2: function/method
  nodeType: 'folder' | 'file' | 'function' | 'class';
  data: {
    filePath: string;
    line?: number;
    col?: number;
    loc?: number;
    language?: string;
    symbolCount?: number;
    kind?: string;
    community?: number;
  };
  position?: { x: number; y: number };
}

export interface SpatialEdge {
  id: string;
  source: string;
  target: string;
  type: 'hierarchy' | 'call' | 'network_bridge' | 'import';
}

export interface SpatialGraphPayload {
  nodes: SpatialNode[];
  edges: SpatialEdge[];
  stats: {
    totalNodes: number;
    totalFiles: number;
    totalFunctions: number;
    totalEdges: number;
    totalLoc: number;
  };
}

export class TopologyBuilder {
  public static buildGraph(scanResult: ScanResult): SpatialGraphPayload {
    const nodes: SpatialNode[] = [];
    const edges: SpatialEdge[] = [];
    const nodeMap = new Map<string, SpatialNode>();
    const seenEdges = new Set<string>();

    let totalLoc = 0;
    let totalFunctions = 0;

    // Cluster map for ML Nebula grouping
    const clusterMap = new Map<string, number>();
    let nextClusterId = 0;

    const getCommunityForPath = (relPath: string): number => {
      const clean = relPath.replace(/\\/g, '/').replace(/^\.\//, '');
      const parts = clean.split('/').filter(p => p && p !== '.');
      let clusterKey = 'root';
      if (parts.length > 0) {
        if (parts[0] === 'src' && parts.length >= 2) {
          clusterKey = `${parts[0]}/${parts[1]}`;
        } else {
          clusterKey = parts[0];
        }
      }
      if (!clusterMap.has(clusterKey)) {
        clusterMap.set(clusterKey, nextClusterId++);
      }
      return clusterMap.get(clusterKey)!;
    };

    // Helper to safely add node
    const addNode = (node: SpatialNode) => {
      if (!nodeMap.has(node.id)) {
        nodeMap.set(node.id, node);
        nodes.push(node);
      }
    };

    // Helper to safely add edge
    const addEdge = (source: string, target: string, type: 'hierarchy' | 'call' | 'network_bridge' | 'import') => {
      if (!source || !target || source === target) return;
      const key = `${type}:${source}->${target}`;
      if (!seenEdges.has(key)) {
        seenEdges.add(key);
        edges.push({
          id: `e-${source}-${target}-${type}`,
          source,
          target,
          type
        });
      }
    };

    // 1. Root and Directory Nodes (Tier 0 Suns)
    const rootDirId = 'dir:root';
    addNode({
      id: rootDirId,
      name: 'root',
      tier: 0,
      nodeType: 'folder',
      data: {
        filePath: '',
        loc: 0,
        community: 0
      }
    });

    const dirIdMap = new Map<string, string>();
    dirIdMap.set('', rootDirId);
    dirIdMap.set('.', rootDirId);

    // Create folder suns in topological depth order
    const sortedDirs = [...scanResult.directories].sort((a, b) => a.split('/').length - b.split('/').length);
    for (const dirPath of sortedDirs) {
      if (!dirPath || dirPath === '.') continue;
      const dirId = `dir:${dirPath}`;
      dirIdMap.set(dirPath, dirId);

      const baseName = path.basename(dirPath);
      addNode({
        id: dirId,
        name: baseName,
        tier: 0,
        nodeType: 'folder',
        data: {
          filePath: dirPath,
          loc: 0,
          community: getCommunityForPath(dirPath)
        }
      });

      // Link to parent directory
      const parentDir = path.dirname(dirPath).replace(/\\/g, '/');
      const parentId = dirIdMap.get(parentDir === '.' ? '' : parentDir) || rootDirId;
      addEdge(parentId, dirId, 'hierarchy');
    }

    // 2. File Planet Nodes (Tier 1 Planets)
    const fileIdMap = new Map<string, string>();
    const symbolIdMap = new Map<string, string>();

    for (const file of scanResult.files) {
      const fileId = `file:${file.relativePath}`;
      fileIdMap.set(file.relativePath, fileId);
      totalLoc += file.loc;
      const fileComm = getCommunityForPath(file.relativePath);

      addNode({
        id: fileId,
        name: file.name,
        tier: 1,
        nodeType: 'file',
        data: {
          filePath: file.filePath,
          loc: file.loc,
          language: file.extension.replace('.', ''),
          symbolCount: file.symbols.length,
          community: fileComm
        }
      });

      // Hierarchy edge: Parent Directory -> File Planet
      const fileDir = path.dirname(file.relativePath).replace(/\\/g, '/');
      const parentDirId = dirIdMap.get(fileDir === '.' ? '' : fileDir) || rootDirId;
      addEdge(parentDirId, fileId, 'hierarchy');

      // 3. Function & Class Moon Nodes (Tier 2 Moons)
      for (const sym of file.symbols) {
        totalFunctions++;
        const symId = `sym:${file.relativePath}::${sym.name}`;
        symbolIdMap.set(`${file.relativePath}::${sym.name}`, symId);
        symbolIdMap.set(sym.name, symId); // Global fallback

        addNode({
          id: symId,
          name: sym.name,
          tier: 2,
          nodeType: sym.kind === 'class' ? 'class' : 'function',
          data: {
            filePath: file.filePath,
            line: sym.line,
            col: sym.col,
            loc: Math.max(1, sym.endLine - sym.line + 1),
            kind: sym.kind,
            community: fileComm
          }
        });

        // Hierarchy edge: File Planet -> Function Moon
        addEdge(fileId, symId, 'hierarchy');
      }
    }

    // 4. Resolve Function Calls & Dependency Edges (Tier 2 Call Conduits)
    for (const file of scanResult.files) {
      for (const call of file.calls) {
        const callerId = symbolIdMap.get(`${file.relativePath}::${call.caller}`);
        const calleeId = symbolIdMap.get(call.callee);

        if (callerId && calleeId && callerId !== calleeId) {
          addEdge(callerId, calleeId, 'call');
        }
      }

      // 5. Resolve Imports (File-to-File & Cross-Stack Bridges)
      const fileId = fileIdMap.get(file.relativePath);
      if (fileId) {
        for (const imp of file.imports) {
          // Normalize relative import paths
          let resolvedRel: string | null = null;
          if (imp.startsWith('.')) {
            const dir = path.dirname(file.relativePath);
            const candidate = path.join(dir, imp).replace(/\\/g, '/');
            for (const ext of ['', '.js', '.jsx', '.ts', '.tsx', '.py', '/index.js', '/index.ts']) {
              if (fileIdMap.has(candidate + ext)) {
                resolvedRel = candidate + ext;
                break;
              }
            }
          }

          if (resolvedRel && fileIdMap.has(resolvedRel)) {
            const targetFileId = fileIdMap.get(resolvedRel)!;
            addEdge(fileId, targetFileId, 'import');
          } else if (imp.includes('api') || imp.includes('http') || imp.includes('localhost') || imp.includes('ws://')) {
            // Bridge line detection (frontend calling backend service)
            for (const otherFile of scanResult.files) {
              if (otherFile.relativePath.includes('api') || otherFile.relativePath.includes('server') || otherFile.relativePath.includes('main')) {
                const targetFileId = fileIdMap.get(otherFile.relativePath);
                if (targetFileId) {
                  addEdge(fileId, targetFileId, 'network_bridge');
                  break;
                }
              }
            }
          }
        }
      }
    }

    return {
      nodes,
      edges,
      stats: {
        totalNodes: nodes.length,
        totalFiles: scanResult.files.length,
        totalFunctions,
        totalEdges: edges.length,
        totalLoc
      }
    };
  }
}
