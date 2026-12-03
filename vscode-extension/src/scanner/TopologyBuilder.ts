// vscode-extension/src/scanner/TopologyBuilder.ts
import * as path from 'path';
import { ScanResult } from './AstScanner';

export interface SpatialNode {
  id: string;
  name: string;
  tier: number; // 0: folder, 1: file, 2: function/method
  nodeType: 'folder' | 'file' | 'function' | 'class';
  data: {
    label: string;
    filePath: string;
    line?: number;
    col?: number;
    loc?: number;
    language?: string;
    symbolCount?: number;
    kind?: string;
    complexity?: number;
    risk?: 'low' | 'medium' | 'high';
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

    // Initial seed clusters by top module/folder (refined afterwards via weighted community propagation)
    const clusterMap = new Map<string, number>();
    let nextClusterId = 0;

    const getSeedCommunity = (relPath: string): number => {
      const clean = relPath.replace(/\\/g, '/').replace(/^\.\//, '');
      const parts = clean.split('/').filter(p => p && p !== '.');
      let clusterKey = 'root';
      if (parts.length > 0) {
        clusterKey = parts.length >= 2 && (parts[0] === 'src' || parts[0] === 'webview')
          ? `${parts[0]}/${parts[1]}`
          : parts[0];
      }
      if (!clusterMap.has(clusterKey)) {
        clusterMap.set(clusterKey, nextClusterId++);
      }
      return clusterMap.get(clusterKey)!;
    };

    const addNode = (node: SpatialNode) => {
      if (!nodeMap.has(node.id)) {
        nodeMap.set(node.id, node);
        nodes.push(node);
      }
    };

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

    // 1. Directory Nodes (Natural Hierarchy - Matches backend/core/parser.py without artificial root sphere)
    const dirIdMap = new Map<string, string>();
    const ensureFolderHierarchy = (relFolderPath: string) => {
      const clean = relFolderPath.replace(/\\/g, '/').replace(/\/+$/, '');
      if (!clean || clean === '.') return;

      const parts = clean.split('/').filter(Boolean);
      let currentPath = '';
      for (let i = 0; i < parts.length; i++) {
        const parentPath = currentPath;
        currentPath = currentPath ? `${currentPath}/${parts[i]}` : parts[i];
        const dirId = `folder::${currentPath}`;
        dirIdMap.set(currentPath, dirId);

        if (!nodeMap.has(dirId)) {
          addNode({
            id: dirId,
            name: parts[i],
            tier: 0,
            nodeType: 'folder',
            data: {
              label: parts[i],
              filePath: currentPath,
              loc: 0,
              risk: 'low',
              community: getSeedCommunity(currentPath)
            }
          });
        }

        if (parentPath) {
          const parentId = dirIdMap.get(parentPath);
          if (parentId) {
            addEdge(parentId, dirId, 'hierarchy');
          }
        }
      }
    };

    const sortedDirs = [...scanResult.directories].sort((a, b) => a.split('/').length - b.split('/').length);
    for (const dirPath of sortedDirs) {
      ensureFolderHierarchy(dirPath);
    }

    // 2. File Planet Nodes (Tier 1) & Function/Class Moon Nodes (Tier 2)
    const fileIdMap = new Map<string, string>();
    const pyModuleToFileMap = new Map<string, string>();
    const fileSymbolMap = new Map<string, Map<string, string>>(); // relPath -> (symName -> symId)
    const globalSymbolMap = new Map<string, string[]>(); // symName -> symIds[]
    const backendApiRegistry = new Map<string, string>(); // endpoint key -> nodeId

    for (const file of scanResult.files) {
      const rel = file.relativePath.replace(/\\/g, '/');
      const fileDir = path.dirname(rel).replace(/\\/g, '/');
      if (fileDir && fileDir !== '.') {
        ensureFolderHierarchy(fileDir);
      }

      const fileId = `file::${rel}`;
      fileIdMap.set(rel, fileId);
      totalLoc += file.loc;
      const seedComm = getSeedCommunity(rel);

      // Map Python importable module paths (e.g. "services.ai_service" or "ai_service")
      if (file.extension === '.py') {
        const modDotted = rel.replace(/\.py$/, '').replace(/\//g, '.').replace(/\.__init__$/, '');
        if (modDotted) pyModuleToFileMap.set(modDotted, rel);
        const modBase = path.basename(rel, '.py');
        if (modBase && modBase !== '__init__') pyModuleToFileMap.set(modBase, rel);
        // Strip leading top folder (e.g. backend/services/ai_service.py -> services.ai_service)
        const slashIdx = rel.indexOf('/');
        if (slashIdx !== -1) {
          const subDotted = rel.slice(slashIdx + 1).replace(/\.py$/, '').replace(/\//g, '.').replace(/\.__init__$/, '');
          if (subDotted) pyModuleToFileMap.set(subDotted, rel);
        }
      }

      const fileRisk: 'low' | 'medium' | 'high' =
        file.complexity >= 45 || file.loc >= 900
          ? 'high'
          : file.complexity >= 22 || file.loc >= 380
            ? 'medium'
            : 'low';

      addNode({
        id: fileId,
        name: file.name,
        tier: 1,
        nodeType: 'file',
        data: {
          label: file.name,
          filePath: file.filePath,
          loc: file.loc,
          language: file.extension.replace('.', ''),
          symbolCount: file.symbols.length,
          complexity: file.complexity,
          risk: fileRisk,
          community: seedComm
        }
      });

      if (fileDir && fileDir !== '.') {
        const parentDirId = dirIdMap.get(fileDir);
        if (parentDirId) {
          addEdge(parentDirId, fileId, 'hierarchy');
        }
      }

      // Symbols inside file
      const perFileSyms = new Map<string, string>();
      fileSymbolMap.set(rel, perFileSyms);

      for (const sym of file.symbols) {
        totalFunctions++;
        const symId = `sym::${rel}::${sym.name}::L${sym.line}`;
        if (!perFileSyms.has(sym.name)) {
          perFileSyms.set(sym.name, symId);
        }
        if (!globalSymbolMap.has(sym.name)) {
          globalSymbolMap.set(sym.name, []);
        }
        globalSymbolMap.get(sym.name)!.push(symId);

        const symRisk: 'low' | 'medium' | 'high' =
          sym.complexity >= 20 || sym.loc >= 180
            ? 'high'
            : sym.complexity >= 10 || sym.loc >= 80
              ? 'medium'
              : 'low';

        addNode({
          id: symId,
          name: sym.name,
          tier: 2,
          nodeType: sym.kind === 'class' ? 'class' : 'function',
          data: {
            label: sym.name,
            filePath: file.filePath,
            line: sym.line,
            col: sym.col,
            loc: sym.loc,
            kind: sym.kind,
            complexity: sym.complexity,
            risk: symRisk,
            community: seedComm
          }
        });

        addEdge(fileId, symId, 'hierarchy');
      }

      // Register backend endpoints discovered
      for (const ep of file.endpoints) {
        const targetSymId = perFileSyms.get(ep.symbolName) || fileId;
        backendApiRegistry.set(`${ep.method}::${ep.token}`, targetSymId);
        backendApiRegistry.set(ep.token, targetSymId);
      }
    }

    // 3. Fallback Workspace Root when repository is completely empty
    if (nodes.length === 0) {
      addNode({
        id: 'folder::workspace',
        name: 'Workspace',
        tier: 0,
        nodeType: 'folder',
        position: { x: 0, y: 0 },
        data: {
          label: 'Workspace',
          filePath: '',
          loc: 0,
          risk: 'low',
          community: 0
        }
      });
    }

    // 4. Resolve Imports, Function Calls & Cross-Stack Bridges
    for (const file of scanResult.files) {
      const rel = file.relativePath.replace(/\\/g, '/');
      const fileId = fileIdMap.get(rel);
      const localSyms = fileSymbolMap.get(rel) || new Map<string, string>();
      const importedTargetFiles: string[] = [];

      // A. Imports
      if (fileId) {
        for (const imp of file.imports) {
          let resolvedRel: string | null = null;

          if (file.extension === '.py') {
            if (pyModuleToFileMap.has(imp)) {
              resolvedRel = pyModuleToFileMap.get(imp)!;
            } else if (imp.startsWith('.')) {
              const dots = imp.length - imp.replace(/^\.+/, '').length;
              const modRest = imp.replace(/^\.+/, '');
              const parts = path.dirname(rel).replace(/\\/g, '/').split('/').filter(Boolean);
              const baseParts = parts.slice(0, Math.max(0, parts.length - (dots - 1)));
              const candidateMod = [...baseParts, modRest].filter(Boolean).join('.');
              if (pyModuleToFileMap.has(candidateMod)) {
                resolvedRel = pyModuleToFileMap.get(candidateMod)!;
              }
            }
          } else if (imp.startsWith('.')) {
            const dir = path.dirname(rel).replace(/\\/g, '/');
            const candidate = path.posix.normalize(dir === '.' ? imp : `${dir}/${imp}`);
            for (const ext of ['', '.js', '.jsx', '.ts', '.tsx', '.mjs', '/index.js', '/index.jsx', '/index.ts', '/index.tsx']) {
              if (fileIdMap.has(candidate + ext)) {
                resolvedRel = candidate + ext;
                break;
              }
            }
          } else if (imp.startsWith('@/')) {
            const candidate = `src/${imp.slice(2)}`;
            for (const ext of ['', '.js', '.jsx', '.ts', '.tsx', '/index.js', '/index.jsx', '/index.ts', '/index.tsx']) {
              if (fileIdMap.has(candidate + ext)) {
                resolvedRel = candidate + ext;
                break;
              }
            }
          }

          if (resolvedRel && fileIdMap.has(resolvedRel)) {
            importedTargetFiles.push(resolvedRel);
            const targetFileId = fileIdMap.get(resolvedRel)!;
            addEdge(fileId, targetFileId, 'import');
          }
        }
      }

      // B. Function Calls (prefer same-file first, then imported files, then unique workspace match)
      for (const call of file.calls) {
        const callerId = localSyms.get(call.caller);
        if (!callerId) continue;

        let calleeId: string | undefined = localSyms.get(call.callee);

        if (!calleeId) {
          for (const impRel of importedTargetFiles) {
            const candidate = fileSymbolMap.get(impRel)?.get(call.callee);
            if (candidate) {
              calleeId = candidate;
              break;
            }
          }
        }

        if (!calleeId) {
          const matches = globalSymbolMap.get(call.callee);
          if (matches && matches.length === 1) {
            calleeId = matches[0];
          }
        }

        if (calleeId && callerId !== calleeId) {
          addEdge(callerId, calleeId, 'call');
        }
      }

      // C. Cross-Stack Laser Bridges
      for (const net of file.networkCalls) {
        const callerId = (net.callerSymbol ? localSyms.get(net.callerSymbol) : undefined) || fileId;
        if (!callerId) continue;

        let matchedTarget =
          backendApiRegistry.get(`${net.method}::${net.token}`) ||
          backendApiRegistry.get(net.token);

        if (!matchedTarget) {
          for (const [routeKey, tgt] of backendApiRegistry.entries()) {
            const cleanRoute = routeKey.split('::').pop() || '';
            if (cleanRoute && (net.token.endsWith(cleanRoute) || cleanRoute.endsWith(net.token))) {
              matchedTarget = tgt;
              break;
            }
          }
        }

        if (matchedTarget && matchedTarget !== callerId) {
          addEdge(callerId, matchedTarget, 'network_bridge');
        }
      }
    }

    // 5. Refine Communities via Weighted Label Propagation (mirrors Louvain nebula clustering)
    if (nodes.length > 0 && edges.length > 0) {
      const adj = new Map<string, { target: string; weight: number }[]>();
      nodes.forEach(n => adj.set(n.id, []));

      for (const e of edges) {
        const w = e.type === 'network_bridge' ? 60 : e.type === 'call' ? 40 : e.type === 'import' ? 20 : 4;
        adj.get(e.source)?.push({ target: e.target, weight: w });
        adj.get(e.target)?.push({ target: e.source, weight: w });
      }

      // Function nodes stay synchronized with their file's community; files & folders exchange labels
      for (let iter = 0; iter < 5; iter++) {
        for (const n of nodes) {
          if (n.tier === 2) continue;
          const neighbors = adj.get(n.id);
          if (!neighbors || neighbors.length === 0) continue;

          const counts = new Map<number, number>();
          const selfComm = n.data.community ?? 0;
          counts.set(selfComm, 2);

          for (const nb of neighbors) {
            const nbNode = nodeMap.get(nb.target);
            if (!nbNode) continue;
            const c = nbNode.data.community ?? 0;
            counts.set(c, (counts.get(c) || 0) + nb.weight);
          }

          let bestComm = selfComm;
          let bestScore = -1;
          for (const [c, score] of counts.entries()) {
            if (score > bestScore) {
              bestScore = score;
              bestComm = c;
            }
          }
          n.data.community = bestComm;
        }
      }

      // Sync tier-2 symbol community with host file community so hulls cohesively hug each planetary system
      for (const e of edges) {
        if (e.type === 'hierarchy') {
          const srcNode = nodeMap.get(e.source);
          const tgtNode = nodeMap.get(e.target);
          if (srcNode && tgtNode && tgtNode.tier === 2) {
            tgtNode.data.community = srcNode.data.community;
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
