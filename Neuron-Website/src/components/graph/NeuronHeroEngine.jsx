import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  IDE_PHYSICS_CONFIG,
  createIdePhysicsSimulation
} from '../../utils/spatialPhysicsEngine';
import {
  Folder, FileCode2, ZoomIn, ZoomOut, RotateCcw, Type,
  Minus, Square, X, Files, GitBranch, Brain, Settings,
  Palette, ChevronDown, ChevronRight, FilePlus, FolderPlus,
  RefreshCw, ListCollapse, Play, Bell, CheckCircle2,
  Search, Plus, Columns2, Rows2, Terminal, Trash2, User
} from 'lucide-react';
import NeuronLogo from '../common/NeuronLogo';
import HeroPixiCanvas from './HeroPixiCanvas';

// The 5 official built-in themes directly matching frontend/src/config/themeConfig.js
const THEMES_MAP = {
  black: {
    id: 'black',
    name: 'Obsidian Black',
    isDark: true,
    primary: '#121212',
    secondary: '#191a1b',
    background: '#121314',
    surface: '#161719',
    surfaceHover: '#222426',
    surfaceActive: '#2a2c2e',
    border: '#242628',
    borderSubtle: '#2e3032',
    textBright: '#f8fafc',
    textPrimary: '#e2e8f0',
    textSecondary: '#94a3b8',
    textMuted: '#64748b',
    accent: '#3b82f6',
    folderIcon: '#dcb67a',
    circleColor: '#121212',
    circleBorder: '#4b5563',
    laserBridge: '#00f0ff'
  },
  white: {
    id: 'white',
    name: 'Alabaster White',
    isDark: false,
    primary: '#e8eaed',
    secondary: '#f1f3f4',
    background: '#ffffff',
    surface: '#ffffff',
    surfaceHover: '#e4e7eb',
    surfaceActive: '#dadce0',
    border: '#dadce0',
    borderSubtle: '#d0d4d9',
    textBright: '#111827',
    textPrimary: '#1f2937',
    textSecondary: '#4b5563',
    textMuted: '#6b7280',
    accent: '#2563eb',
    folderIcon: '#b45309',
    circleColor: '#ffffff',
    circleBorder: '#cbd5e1',
    laserBridge: '#0284c7'
  },
  pink: {
    id: 'pink',
    name: 'Sakura Rose',
    isDark: true,
    primary: '#1e111a',
    secondary: '#271622',
    background: '#180c14',
    surface: '#2e1828',
    surfaceHover: '#381b31',
    surfaceActive: '#47223e',
    border: '#3c1e33',
    borderSubtle: '#4a253f',
    textBright: '#fff1f2',
    textPrimary: '#fce7f3',
    textSecondary: '#f472b6',
    textMuted: '#9d6a89',
    accent: '#ec4899',
    folderIcon: '#f472b6',
    circleColor: '#f472b6',
    circleBorder: '#fb7185',
    laserBridge: '#f472b6'
  },
  galaxy: {
    id: 'galaxy',
    name: 'Galaxy Dark Blue',
    isDark: true,
    primary: '#090d16',
    secondary: '#0e1422',
    background: '#080b12',
    surface: '#121929',
    surfaceHover: '#1a243a',
    surfaceActive: '#243252',
    border: '#1c2842',
    borderSubtle: '#253556',
    textBright: '#f0f6fc',
    textPrimary: '#cbd5e1',
    textSecondary: '#8ba2c4',
    textMuted: '#506689',
    accent: '#38bdf8',
    folderIcon: '#38bdf8',
    circleColor: '#0e172a',
    circleBorder: '#38bdf8',
    laserBridge: '#38bdf8'
  },
  rosewater: {
    id: 'rosewater',
    name: 'Sakura Mist',
    isDark: false,
    primary: '#fdf2f4',
    secondary: '#fff1f4',
    background: '#ffffff',
    surface: '#ffffff',
    surfaceHover: '#fce7ec',
    surfaceActive: '#fad2df',
    border: '#f4d3dc',
    borderSubtle: '#eabecb',
    textBright: '#1e141a',
    textPrimary: '#36222e',
    textSecondary: '#6b495d',
    textMuted: '#967285',
    accent: '#db2777',
    folderIcon: '#db2777',
    circleColor: '#fce7ec',
    circleBorder: '#db2777',
    laserBridge: '#db2777'
  }
};

// Official physics constants matching frontend/src/config/engineConfig.js
const ENGINE_LAWS = {
  PHYSICS: IDE_PHYSICS_CONFIG
};

// Authentic Neuron Repository Graph Specification
const NEURON_GRAPH_DATA = {
  nodes: [
    // Root Folders (Tier 0)
    { id: 'backend', label: 'backend', nodeType: 'folder', tier: 0, community: 0 },
    { id: 'frontend', label: 'frontend', nodeType: 'folder', tier: 0, community: 3 },

    // Backend Subfolders
    { id: 'backend/api', label: 'api', parentId: 'backend', nodeType: 'folder', tier: 0, community: 0 },
    { id: 'backend/core', label: 'core', parentId: 'backend', nodeType: 'folder', tier: 0, community: 0 },
    { id: 'backend/ml', label: 'ml', parentId: 'backend', nodeType: 'folder', tier: 0, community: 1 },
    { id: 'backend/services', label: 'services', parentId: 'backend', nodeType: 'folder', tier: 0, community: 2 },

    // Frontend Subfolders
    { id: 'frontend/src', label: 'src', parentId: 'frontend', nodeType: 'folder', tier: 0, community: 3 },
    { id: 'frontend/src/components', label: 'components', parentId: 'frontend/src', nodeType: 'folder', tier: 0, community: 4 },
    { id: 'frontend/src/hooks', label: 'hooks', parentId: 'frontend/src', nodeType: 'folder', tier: 0, community: 5 },

    // Community 0: Backend Core & API
    { id: 'backend/core/parser.py', label: 'parser.py', parentId: 'backend/core', nodeType: 'file', tier: 1, community: 0, risk: 'high' },
    { id: 'backend/core/mutator.py', label: 'mutator.py', parentId: 'backend/core', nodeType: 'file', tier: 1, community: 0, risk: 'medium' },
    { id: 'backend/core/state.py', label: 'state.py', parentId: 'backend/core', nodeType: 'file', tier: 1, community: 0 },
    { id: 'backend/core/js_mutator.py', label: 'js_mutator.py', parentId: 'backend/core', nodeType: 'file', tier: 1, community: 0 },
    { id: 'backend/api/websocket_router.py', label: 'websocket_router.py', parentId: 'backend/api', nodeType: 'file', tier: 1, community: 0 },
    { id: 'backend/main.py', label: 'main.py', parentId: 'backend', nodeType: 'file', tier: 1, community: 0 },

    // Community 1: ML Analyzer
    { id: 'backend/ml/analyzer.py', label: 'analyzer.py', parentId: 'backend/ml', nodeType: 'file', tier: 1, community: 1, risk: 'high' },

    // Community 2: Services & AI
    { id: 'backend/services/ai_service.py', label: 'ai_service.py', parentId: 'backend/services', nodeType: 'file', tier: 1, community: 2 },
    { id: 'backend/services/terminal_service.py', label: 'terminal_service.py', parentId: 'backend/services', nodeType: 'file', tier: 1, community: 2 },

    // Community 3: Frontend Core
    { id: 'frontend/src/App.jsx', label: 'App.jsx', parentId: 'frontend/src', nodeType: 'file', tier: 1, community: 3, risk: 'high' },
    { id: 'frontend/src/main.jsx', label: 'main.jsx', parentId: 'frontend/src', nodeType: 'file', tier: 1, community: 3 },
    { id: 'frontend/package.json', label: 'package.json', parentId: 'frontend', nodeType: 'file', tier: 1, community: 3 },

    // Community 4: UI Components
    { id: 'frontend/src/components/CodeEditor.jsx', label: 'CodeEditor.jsx', parentId: 'frontend/src/components', nodeType: 'file', tier: 1, community: 4 },
    { id: 'frontend/src/components/TerminalPanel.jsx', label: 'TerminalPanel.jsx', parentId: 'frontend/src/components', nodeType: 'file', tier: 1, community: 4 },
    { id: 'frontend/src/components/TopBar.jsx', label: 'TopBar.jsx', parentId: 'frontend/src/components', nodeType: 'file', tier: 1, community: 4 },

    // Community 5: Hooks
    { id: 'frontend/src/hooks/usePhysicsEngine.js', label: 'usePhysicsEngine.js', parentId: 'frontend/src/hooks', nodeType: 'file', tier: 1, community: 5, risk: 'medium' },
    { id: 'frontend/src/hooks/useWorkspace.js', label: 'useWorkspace.js', parentId: 'frontend/src/hooks', nodeType: 'file', tier: 1, community: 5 },

    // Orbiting Functions (Tier 2 Moons)
    { id: 'parser.py::parse_ast()', label: 'parse_ast()', parentId: 'backend/core/parser.py', nodeType: 'function', tier: 2, community: 0 },
    { id: 'parser.py::extract_symbols()', label: 'extract_symbols()', parentId: 'backend/core/parser.py', nodeType: 'function', tier: 2, community: 0 },
    { id: 'parser.py::build_call_graph()', label: 'build_call_graph()', parentId: 'backend/core/parser.py', nodeType: 'function', tier: 2, community: 0 },
    { id: 'mutator.py::apply_refactor()', label: 'apply_refactor()', parentId: 'backend/core/mutator.py', nodeType: 'function', tier: 2, community: 0 },
    { id: 'mutator.py::rollback_state()', label: 'rollback_state()', parentId: 'backend/core/mutator.py', nodeType: 'function', tier: 2, community: 0 },
    { id: 'websocket_router.py::ws_handler()', label: 'ws_handler()', parentId: 'backend/api/websocket_router.py', nodeType: 'function', tier: 2, community: 0 },
    { id: 'analyzer.py::analyze_graph_ml()', label: 'analyze_graph_ml()', parentId: 'backend/ml/analyzer.py', nodeType: 'function', tier: 2, community: 1 },
    { id: 'analyzer.py::compute_entropy()', label: 'compute_entropy()', parentId: 'backend/ml/analyzer.py', nodeType: 'function', tier: 2, community: 1 },
    { id: 'analyzer.py::detect_communities()', label: 'detect_communities()', parentId: 'backend/ml/analyzer.py', nodeType: 'function', tier: 2, community: 1 },
    { id: 'ai_service.py::supervise_step()', label: 'supervise_step()', parentId: 'backend/services/ai_service.py', nodeType: 'function', tier: 2, community: 2 },
    { id: 'ai_service.py::evaluate_csp()', label: 'evaluate_csp()', parentId: 'backend/services/ai_service.py', nodeType: 'function', tier: 2, community: 2 },
    { id: 'CodeEditor.jsx::handleEdit()', label: 'handleEdit()', parentId: 'frontend/src/components/CodeEditor.jsx', nodeType: 'function', tier: 2, community: 4 },
    { id: 'TerminalPanel.jsx::runCommand()', label: 'runCommand()', parentId: 'frontend/src/components/TerminalPanel.jsx', nodeType: 'function', tier: 2, community: 4 },
    { id: 'usePhysicsEngine.js::tick()', label: 'usePhysicsEngine()', parentId: 'frontend/src/hooks/usePhysicsEngine.js', nodeType: 'function', tier: 2, community: 5 },
    { id: 'usePhysicsEngine.js::emitNode()', label: 'emitNextNode()', parentId: 'frontend/src/hooks/usePhysicsEngine.js', nodeType: 'function', tier: 2, community: 5 },
    { id: 'useWorkspace.js::syncMove()', label: 'syncNodeMove()', parentId: 'frontend/src/hooks/useWorkspace.js', nodeType: 'function', tier: 2, community: 5 },
    { id: 'App.jsx::initWorkspace()', label: 'initWorkspace()', parentId: 'frontend/src/App.jsx', nodeType: 'function', tier: 2, community: 3 }
  ],
  edges: [
    // Hierarchy
    { id: 'e-b-api', source: 'backend', target: 'backend/api', type: 'hierarchy' },
    { id: 'e-b-core', source: 'backend', target: 'backend/core', type: 'hierarchy' },
    { id: 'e-b-ml', source: 'backend', target: 'backend/ml', type: 'hierarchy' },
    { id: 'e-b-srv', source: 'backend', target: 'backend/services', type: 'hierarchy' },
    { id: 'e-b-main', source: 'backend', target: 'backend/main.py', type: 'hierarchy' },

    { id: 'e-f-src', source: 'frontend', target: 'frontend/src', type: 'hierarchy' },
    { id: 'e-f-cmp', source: 'frontend/src', target: 'frontend/src/components', type: 'hierarchy' },
    { id: 'e-f-hk', source: 'frontend/src', target: 'frontend/src/hooks', type: 'hierarchy' },
    { id: 'e-f-app', source: 'frontend/src', target: 'frontend/src/App.jsx', type: 'hierarchy' },
    { id: 'e-f-main', source: 'frontend/src', target: 'frontend/src/main.jsx', type: 'hierarchy' },
    { id: 'e-f-pkg', source: 'frontend', target: 'frontend/package.json', type: 'hierarchy' },

    { id: 'e-p-parse', source: 'backend/core', target: 'backend/core/parser.py', type: 'hierarchy' },
    { id: 'e-p-mut', source: 'backend/core', target: 'backend/core/mutator.py', type: 'hierarchy' },
    { id: 'e-p-state', source: 'backend/core', target: 'backend/core/state.py', type: 'hierarchy' },
    { id: 'e-p-jsm', source: 'backend/core', target: 'backend/core/js_mutator.py', type: 'hierarchy' },
    { id: 'e-p-ws', source: 'backend/api', target: 'backend/api/websocket_router.py', type: 'hierarchy' },
    { id: 'e-p-an', source: 'backend/ml', target: 'backend/ml/analyzer.py', type: 'hierarchy' },
    { id: 'e-p-ais', source: 'backend/services', target: 'backend/services/ai_service.py', type: 'hierarchy' },
    { id: 'e-p-tms', source: 'backend/services', target: 'backend/services/terminal_service.py', type: 'hierarchy' },

    { id: 'e-p-ce', source: 'frontend/src/components', target: 'frontend/src/components/CodeEditor.jsx', type: 'hierarchy' },
    { id: 'e-p-tp', source: 'frontend/src/components', target: 'frontend/src/components/TerminalPanel.jsx', type: 'hierarchy' },
    { id: 'e-p-top', source: 'frontend/src/components', target: 'frontend/src/components/TopBar.jsx', type: 'hierarchy' },
    { id: 'e-p-ph', source: 'frontend/src/hooks', target: 'frontend/src/hooks/usePhysicsEngine.js', type: 'hierarchy' },
    { id: 'e-p-wsy', source: 'frontend/src/hooks', target: 'frontend/src/hooks/useWorkspace.js', type: 'hierarchy' },

    { id: 'e-f1', source: 'backend/core/parser.py', target: 'parser.py::parse_ast()', type: 'hierarchy' },
    { id: 'e-f2', source: 'backend/core/parser.py', target: 'parser.py::extract_symbols()', type: 'hierarchy' },
    { id: 'e-f3', source: 'backend/core/parser.py', target: 'parser.py::build_call_graph()', type: 'hierarchy' },
    { id: 'e-f4', source: 'backend/core/mutator.py', target: 'mutator.py::apply_refactor()', type: 'hierarchy' },
    { id: 'e-f5', source: 'backend/core/mutator.py', target: 'mutator.py::rollback_state()', type: 'hierarchy' },
    { id: 'e-f6', source: 'backend/api/websocket_router.py', target: 'websocket_router.py::ws_handler()', type: 'hierarchy' },
    { id: 'e-f7', source: 'backend/ml/analyzer.py', target: 'analyzer.py::analyze_graph_ml()', type: 'hierarchy' },
    { id: 'e-f8', source: 'backend/ml/analyzer.py', target: 'analyzer.py::compute_entropy()', type: 'hierarchy' },
    { id: 'e-f9', source: 'backend/ml/analyzer.py', target: 'analyzer.py::detect_communities()', type: 'hierarchy' },
    { id: 'e-f10', source: 'backend/services/ai_service.py', target: 'ai_service.py::supervise_step()', type: 'hierarchy' },
    { id: 'e-f11', source: 'backend/services/ai_service.py', target: 'ai_service.py::evaluate_csp()', type: 'hierarchy' },
    { id: 'e-f12', source: 'frontend/src/components/CodeEditor.jsx', target: 'CodeEditor.jsx::handleEdit()', type: 'hierarchy' },
    { id: 'e-f13', source: 'frontend/src/components/TerminalPanel.jsx', target: 'TerminalPanel.jsx::runCommand()', type: 'hierarchy' },
    { id: 'e-f14', source: 'frontend/src/hooks/usePhysicsEngine.js', target: 'usePhysicsEngine.js::tick()', type: 'hierarchy' },
    { id: 'e-f15', source: 'frontend/src/hooks/usePhysicsEngine.js', target: 'usePhysicsEngine.js::emitNode()', type: 'hierarchy' },
    { id: 'e-f16', source: 'frontend/src/hooks/useWorkspace.js', target: 'useWorkspace.js::syncMove()', type: 'hierarchy' },
    { id: 'e-f17', source: 'frontend/src/App.jsx', target: 'App.jsx::initWorkspace()', type: 'hierarchy' },

    // Call Conduits (#9f00ad)
    { id: 'call-1', source: 'backend/api/websocket_router.py', target: 'backend/ml/analyzer.py', type: 'call' },
    { id: 'call-2', source: 'backend/ml/analyzer.py', target: 'backend/core/parser.py', type: 'call' },
    { id: 'call-3', source: 'backend/services/ai_service.py', target: 'backend/core/mutator.py', type: 'call' },
    { id: 'call-4', source: 'frontend/src/App.jsx', target: 'frontend/src/components/CodeEditor.jsx', type: 'call' },
    { id: 'call-5', source: 'frontend/src/components/CodeEditor.jsx', target: 'frontend/src/hooks/useWorkspace.js', type: 'call' },
    { id: 'call-6', source: 'frontend/src/hooks/usePhysicsEngine.js', target: 'frontend/src/hooks/useWorkspace.js', type: 'call' },

    // Cross-Stack Laser Bridges (#00f0ff)
    { id: 'bridge-1', source: 'frontend/src/hooks/useWorkspace.js', target: 'backend/api/websocket_router.py', type: 'network_bridge' },
    { id: 'bridge-2', source: 'frontend/src/components/TerminalPanel.jsx', target: 'backend/services/terminal_service.py', type: 'network_bridge' },
    { id: 'bridge-3', source: 'frontend/src/App.jsx', target: 'backend/services/ai_service.py', type: 'network_bridge' }
  ]
};

const CODE_FILES = {
  app: {
    name: 'App.jsx',
    breadcrumb: ['frontend', 'src', 'App.jsx'],
    lang: 'JavaScript React',
    lines: [
      { n: 1, parts: [{ t: '// src/App.jsx', c: 'comment' }] },
      { n: 2, parts: [{ t: 'import', c: 'kw' }, { t: ' React, { useEffect, useRef } ', c: 'plain' }, { t: 'from', c: 'kw' }, { t: " 'react'", c: 'str' }, { t: ';', c: 'plain' }] },
      { n: 3, parts: [{ t: 'import', c: 'kw' }, { t: ' PixiSpatialEngine ', c: 'sym' }, { t: 'from', c: 'kw' }, { t: " './components/canvas/PixiSpatialEngine'", c: 'str' }, { t: ';', c: 'plain' }] },
      { n: 4, parts: [{ t: 'import', c: 'kw' }, { t: ' { useWorkspace } ', c: 'plain' }, { t: 'from', c: 'kw' }, { t: " './hooks/useWorkspace'", c: 'str' }, { t: ';', c: 'plain' }] },
      { n: 5, parts: [{ t: 'import', c: 'kw' }, { t: ' { usePhysicsEngine } ', c: 'plain' }, { t: 'from', c: 'kw' }, { t: " './hooks/usePhysicsEngine'", c: 'str' }, { t: ';', c: 'plain' }] },
      { n: 6, parts: [] },
      { n: 7, parts: [{ t: 'export default function', c: 'kw' }, { t: ' ', c: 'plain' }, { t: 'NeuronApp', c: 'fn' }, { t: '() {', c: 'plain' }] },
      { n: 8, parts: [{ t: '  const', c: 'kw' }, { t: ' { workspace, activeRay } = ', c: 'plain' }, { t: 'useWorkspace', c: 'sym' }, { t: '();', c: 'plain' }] },
      { n: 9, parts: [{ t: '  const', c: 'kw' }, { t: ' { simDataRef, onDrag } = ', c: 'plain' }, { t: 'usePhysicsEngine', c: 'sym' }, { t: '(workspace.nodes);', c: 'plain' }] },
      { n: 10, parts: [] },
      { n: 11, parts: [{ t: '  return', c: 'kw' }, { t: ' (', c: 'plain' }] },
      { n: 12, parts: [{ t: '    <', c: 'plain' }, { t: 'PixiSpatialEngine', c: 'sym' }] },
      { n: 13, parts: [{ t: '      simDataRef', c: 'attr' }, { t: '={simDataRef}', c: 'plain' }] },
      { n: 14, parts: [{ t: '      activeRay', c: 'attr' }, { t: '={activeRay}', c: 'plain' }] },
      { n: 15, parts: [{ t: '      onDragMove', c: 'attr' }, { t: '={onDrag}', c: 'plain' }] },
      { n: 16, parts: [{ t: '    />', c: 'plain' }] },
      { n: 17, parts: [{ t: '  );', c: 'plain' }] },
      { n: 18, parts: [{ t: '}', c: 'plain' }] }
    ]
  },
  parser: {
    name: 'parser.py',
    breadcrumb: ['backend', 'core', 'parser.py'],
    lang: 'Python',
    lines: [
      { n: 1, parts: [{ t: '# backend/core/parser.py', c: 'comment' }] },
      { n: 2, parts: [{ t: 'import', c: 'kw' }, { t: ' ast', c: 'plain' }] },
      { n: 3, parts: [{ t: 'from', c: 'kw' }, { t: ' tree_sitter ', c: 'plain' }, { t: 'import', c: 'kw' }, { t: ' Parser', c: 'sym' }] },
      { n: 4, parts: [] },
      { n: 5, parts: [{ t: 'class', c: 'kw' }, { t: ' ', c: 'plain' }, { t: 'CodebaseASTParser', c: 'fn' }, { t: ':', c: 'plain' }] },
      { n: 6, parts: [{ t: '    def', c: 'kw' }, { t: ' ', c: 'plain' }, { t: 'parse_ast', c: 'sym' }, { t: '(self, content: str):', c: 'plain' }] },
      { n: 7, parts: [{ t: '        tree = ast.parse(content)', c: 'plain' }] },
      { n: 8, parts: [{ t: '        symbols = self.extract_symbols(tree)', c: 'plain' }] },
      { n: 9, parts: [{ t: '        return', c: 'kw' }, { t: ' { ', c: 'plain' }, { t: '"symbols"', c: 'str' }, { t: ': symbols, ', c: 'plain' }, { t: '"risk"', c: 'str' }, { t: ': ', c: 'plain' }, { t: '"high"', c: 'str' }, { t: ' }', c: 'plain' }] }
    ]
  },
  analyzer: {
    name: 'analyzer.py',
    breadcrumb: ['backend', 'ml', 'analyzer.py'],
    lang: 'Python',
    lines: [
      { n: 1, parts: [{ t: '# backend/ml/analyzer.py', c: 'comment' }] },
      { n: 2, parts: [{ t: 'import', c: 'kw' }, { t: ' networkx ', c: 'plain' }, { t: 'as', c: 'kw' }, { t: ' nx', c: 'plain' }] },
      { n: 3, parts: [{ t: 'from', c: 'kw' }, { t: ' networkx.algorithms.community ', c: 'plain' }, { t: 'import', c: 'kw' }, { t: ' louvain_communities', c: 'sym' }] },
      { n: 4, parts: [] },
      { n: 5, parts: [{ t: 'def', c: 'kw' }, { t: ' ', c: 'plain' }, { t: 'analyze_graph_ml', c: 'fn' }, { t: '(nodes, edges):', c: 'plain' }] },
      { n: 6, parts: [{ t: '    G = nx.Graph()', c: 'plain' }] },
      { n: 7, parts: [{ t: '    communities = louvain_communities(G, resolution=1.05, seed=42)', c: 'plain' }] },
      { n: 8, parts: [{ t: '    pagerank = nx.pagerank(G, alpha=0.85)', c: 'plain' }] },
      { n: 9, parts: [{ t: '    return', c: 'kw' }, { t: ' { ', c: 'plain' }, { t: '"communities"', c: 'str' }, { t: ': communities, ', c: 'plain' }, { t: '"pagerank"', c: 'str' }, { t: ': pagerank }', c: 'plain' }] }
    ]
  }
};

export default function NeuronHeroEngine() {
  const containerRef = useRef(null);
  const minimapCanvasRef = useRef(null);
  const controlsRef = useRef(null);

  const [zoomDisplay, setZoomDisplay] = useState(82);
  const [rendererMode, setRendererMode] = useState('WebGPU');
  const [activeThemeId, setActiveThemeId] = useState('black');
  const activeTheme = THEMES_MAP[activeThemeId] || THEMES_MAP.black;
  const [isThemePickerOpen, setIsThemePickerOpen] = useState(false);

  const [activeMenu, setActiveMenu] = useState(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSidebarView, setActiveSidebarView] = useState('explorer');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isSplitView, setIsSplitView] = useState(true);
  const [activeCodeTab, setActiveCodeTab] = useState('app');
  const [isTerminalOpen, setIsTerminalOpen] = useState(true);
  const [activeTerminalTab, setActiveTerminalTab] = useState('terminal');
  const [terminalInput, setTerminalInput] = useState('');
  const [terminalHistory, setTerminalHistory] = useState([
    { cmd: 'python -m backend.ml.analyzer', stdout: '[Neuron ML] Louvain modularity detected 6 nebulae (Q=0.742) · 43 nodes · 52 links' }
  ]);

  const [openFolders, setOpenFolders] = useState({
    neuron: true,
    backend: false,
    backendApi: false,
    backendCore: false,
    backendMl: false,
    backendServices: false,
    frontend: true,
    frontendSrc: true,
    frontendComponents: false,
    frontendHooks: false
  });

  const [showLabels, setShowLabels] = useState(true);
  const [selectedNode, setSelectedNode] = useState(null);
  const [hoveredNode, setHoveredNode] = useState(null);
  const [isCanvasFocused, setIsCanvasFocused] = useState(false);
  const [showScrollHint, setShowScrollHint] = useState(false);
  const [refactorOn, setRefactorOn] = useState(true);

  const menuRef = useRef(null);
  const searchRef = useRef(null);
  const themePopoverRef = useRef(null);
  const themeButtonRef = useRef(null);
  const hintTimeoutRef = useRef(null);

  // Zero-copy simulation store shared with HeroPixiCanvas
  const simDataRef = useRef({ nodes: [], edges: [] });
  const simulationRef = useRef(null);
  const spawnTimerRef = useRef(null);
  const nodeLookupRef = useRef(new Map());

  const startSimulationAndSpawning = useCallback(() => {
    if (spawnTimerRef.current) {
      clearTimeout(spawnTimerRef.current);
      spawnTimerRef.current = null;
    }
    if (simulationRef.current) {
      simulationRef.current.stop();
      simulationRef.current = null;
    }

    const rawNodes = NEURON_GRAPH_DATA.nodes.map((n, idx) => ({
      ...n,
      id: String(n.id),
      x: Math.cos(idx * 0.7) * (25 + idx * 3),
      y: Math.sin(idx * 0.7) * (25 + idx * 3),
      vx: 0,
      vy: 0,
      fx: null,
      fy: null,
      worldRadius: n.nodeType === 'folder' ? 36 : n.nodeType === 'file' ? 18 : 10,
      spawnProgress: 0,
      isSpawned: false
    }));

    const nodeLookup = new Map(rawNodes.map((n) => [n.id, n]));
    nodeLookupRef.current = nodeLookup;

    const parentMap = new Map();
    const childrenMap = new Map();
    NEURON_GRAPH_DATA.edges.forEach((e) => {
      if (e.type === 'hierarchy') {
        parentMap.set(e.target, e.source);
        if (!childrenMap.has(e.source)) childrenMap.set(e.source, []);
        childrenMap.get(e.source).push(e.target);
      }
    });

    const rawEdges = NEURON_GRAPH_DATA.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      type: e.type
    }));

    const rootNodes = rawNodes.filter((n) => !parentMap.has(n.id));
    const activePool = [];
    const activeNodeIds = new Set();

    rootNodes.forEach((root, idx) => {
      root.isSpawned = true;
      root.spawnProgress = 0;
      root.x = idx === 0 ? -110 : 110;
      root.y = 0;
      activePool.push(root);
      activeNodeIds.add(root.id);
    });

    const getActiveEdges = () => rawEdges.filter((e) => {
      const s = typeof e.source === 'object' ? e.source.id : e.source;
      const t = typeof e.target === 'object' ? e.target.id : e.target;
      return activeNodeIds.has(s) && activeNodeIds.has(t);
    });

    simDataRef.current.nodes = activePool;
    simDataRef.current.edges = getActiveEdges();

    const { simulation, linkForce } = createIdePhysicsSimulation(activePool, simDataRef.current.edges);
    simulation.restart();
    simulationRef.current = simulation;

    const spawnQueue = [];
    const queuedSet = new Set(activeNodeIds);
    const bfsQueue = [...rootNodes];
    while (bfsQueue.length > 0) {
      const curr = bfsQueue.shift();
      const kids = childrenMap.get(curr.id) || [];
      kids.forEach((cId) => {
        if (!queuedSet.has(cId)) {
          queuedSet.add(cId);
          const child = nodeLookup.get(cId);
          if (child) {
            bfsQueue.push(child);
            spawnQueue.push(child);
          }
        }
      });
    }
    rawNodes.forEach((n) => {
      if (!queuedSet.has(n.id)) {
        queuedSet.add(n.id);
        spawnQueue.push(n);
      }
    });

    const delayMs = 35;
    const emitNext = () => {
      if (spawnQueue.length === 0) {
        spawnTimerRef.current = null;
        return;
      }
      const node = spawnQueue.shift();
      const parentId = parentMap.get(node.id);
      const parentNode = parentId ? nodeLookup.get(parentId) : null;
      const angle = Math.random() * Math.PI * 2;

      if (!parentNode || !parentNode.isSpawned) {
        node.x = Math.cos(angle) * 50;
        node.y = Math.sin(angle) * 50;
      } else {
        node.x = parentNode.x + Math.cos(angle) * 14;
        node.y = parentNode.y + Math.sin(angle) * 14;
        const speed = node.nodeType === 'file' ? 6.5 : node.nodeType === 'folder' ? 7.5 : 3.5;
        node.vx = (parentNode.vx || 0) * 0.2 + Math.cos(angle) * speed;
        node.vy = (parentNode.vy || 0) * 0.2 + Math.sin(angle) * speed;
      }

      node.isSpawned = true;
      node.spawnProgress = 0;
      activePool.push(node);
      activeNodeIds.add(node.id);

      const nextEdges = getActiveEdges();
      simDataRef.current.edges = nextEdges;
      simulation.nodes(activePool);
      linkForce.links(nextEdges);
      simulation.alpha(Math.max(simulation.alpha(), 0.28)).restart();

      spawnTimerRef.current = setTimeout(emitNext, delayMs);
    };

    spawnTimerRef.current = setTimeout(emitNext, 90);
  }, []);

  useEffect(() => {
    startSimulationAndSpawning();
    return () => {
      if (spawnTimerRef.current) clearTimeout(spawnTimerRef.current);
      if (simulationRef.current) simulationRef.current.stop();
    };
  }, [startSimulationAndSpawning]);

  // Outside-click handlers for menus, theme picker, search palette
  useEffect(() => {
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setActiveMenu(null);
      if (searchRef.current && !searchRef.current.contains(e.target)) setIsSearchOpen(false);
      if (
        themePopoverRef.current &&
        !themePopoverRef.current.contains(e.target) &&
        themeButtonRef.current &&
        !themeButtonRef.current.contains(e.target)
      ) {
        setIsThemePickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const handleDragStart = useCallback((nodeId, x, y) => {
    const node = nodeLookupRef.current.get(nodeId);
    if (!node) return;
    node.fx = x;
    node.fy = y;
    simulationRef.current?.alphaTarget(ENGINE_LAWS.PHYSICS.DRAGGING_ALPHA).restart();
  }, []);

  const handleDragMove = useCallback((nodeId, x, y) => {
    const node = nodeLookupRef.current.get(nodeId);
    if (!node) return;
    node.fx = x;
    node.fy = y;
  }, []);

  const handleDragEnd = useCallback((nodeId) => {
    const node = nodeLookupRef.current.get(nodeId);
    if (!node) return;
    node.fx = null;
    node.fy = null;
    simulationRef.current?.alphaTarget(ENGINE_LAWS.PHYSICS.RESTING_ALPHA);
  }, []);

  const handleNodeDoubleClick = useCallback((node) => {
    if (!node) return;
    const id = String(node.id || '');
    if (id.includes('parser')) {
      setIsSplitView(true);
      setActiveCodeTab('parser');
    } else if (id.includes('analyzer')) {
      setIsSplitView(true);
      setActiveCodeTab('analyzer');
    } else if (id.includes('App')) {
      setIsSplitView(true);
      setActiveCodeTab('app');
    }
  }, []);

  const handleScrollWithoutFocus = useCallback(() => {
    setShowScrollHint(true);
    if (hintTimeoutRef.current) clearTimeout(hintTimeoutRef.current);
    hintTimeoutRef.current = setTimeout(() => setShowScrollHint(false), 1400);
  }, []);

  const filteredSearchNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = NEURON_GRAPH_DATA.nodes;
    if (!q) return list.slice(0, 7);
    return list.filter((n) => n.label.toLowerCase().includes(q) || n.id.toLowerCase().includes(q)).slice(0, 7);
  }, [searchQuery]);

  const handleTerminalSubmit = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const cmd = terminalInput.trim();
    if (!cmd) return;
    if (cmd === 'clear' || cmd === 'cls') {
      setTerminalHistory([]);
      setTerminalInput('');
      return;
    }
    let output = `'${cmd}' executed (exit code 0)`;
    if (cmd === 'git status') {
      output = 'On branch main\n  modified: backend/ml/analyzer.py\n  modified: frontend/src/App.jsx';
    } else if (cmd === 'python -m backend.ml.analyzer') {
      output = '[Neuron ML] Louvain modularity detected 6 nebulae (Q=0.742) · 43 nodes · 52 links';
    } else if (cmd === 'help' || cmd === '?') {
      output = 'Commands: git status, python -m backend.ml.analyzer, clear, ls';
    } else if (cmd === 'ls' || cmd === 'dir') {
      output = 'backend/   frontend/   docs/   tests/   README.md';
    }
    setTerminalHistory((prev) => [...prev, { cmd, stdout: output }]);
    setTerminalInput('');
  };

  const activeFileObj = CODE_FILES[activeCodeTab] || CODE_FILES.app;

  const getTokenColor = (type) => {
    if (activeTheme.isDark) {
      if (type === 'kw') return '#c084fc';
      if (type === 'sym') return '#60a5fa';
      if (type === 'str') return '#4ade80';
      if (type === 'fn') return '#fcd34d';
      if (type === 'attr') return '#38bdf8';
      if (type === 'comment') return activeTheme.textMuted;
      return activeTheme.textPrimary;
    }
    if (type === 'kw') return '#9333ea';
    if (type === 'sym') return '#2563eb';
    if (type === 'str') return '#059669';
    if (type === 'fn') return '#b45309';
    if (type === 'attr') return '#0284c7';
    if (type === 'comment') return activeTheme.textMuted;
    return activeTheme.textPrimary;
  };

  return (
    <div
      ref={containerRef}
      onBlur={() => setIsCanvasFocused(false)}
      className="w-full h-[630px] md:h-[690px] rounded-xl overflow-hidden shadow-2xl flex flex-col font-sans select-none relative text-left border transition-colors duration-200"
      style={{
        backgroundColor: activeTheme.background,
        borderColor: activeTheme.border,
        color: activeTheme.textPrimary,
        '--ide-background': activeTheme.background,
        '--ide-border': activeTheme.border,
        '--ide-text-bright': activeTheme.textBright,
        '--ide-text-secondary': activeTheme.textSecondary
      }}
    >
      {/* 1. TOP BAR (Exact match to TopBar.jsx + CommandPalette centered Search pill) */}
      <div
        className="h-[42px] shrink-0 border-b flex items-center justify-between pl-3 pr-0 text-[12px] font-sans select-none z-[150] relative transition-colors duration-150"
        style={{
          backgroundColor: activeTheme.primary,
          borderColor: activeTheme.border,
          color: activeTheme.textPrimary
        }}
      >
        {/* Left: Vector NeuronLogo + Menus */}
        <div className="flex items-center gap-3">
          <div className="flex items-center pr-1 cursor-default" title="Neuron Spatial IDE">
            <NeuronLogo size={18} color={activeTheme.accent} />
          </div>

          <div className="hidden sm:flex items-center text-xs font-mono" ref={menuRef}>
            {['File', 'Edit', 'Layout', 'Help'].map((item) => (
              <div key={item} className="relative">
                <button
                  type="button"
                  onClick={() => setActiveMenu(activeMenu === item ? null : item)}
                  className="px-2.5 py-1 rounded-lg text-[11.5px] transition-colors cursor-pointer"
                  style={{
                    backgroundColor: activeMenu === item ? activeTheme.surfaceActive : 'transparent',
                    color: activeMenu === item ? activeTheme.textBright : activeTheme.textSecondary
                  }}
                >
                  {item}
                </button>

                {activeMenu === item && (
                  <div
                    className="absolute top-full left-0 mt-1 w-52 border shadow-2xl rounded-xl p-1 text-[11px] font-mono backdrop-blur-xl z-[250]"
                    style={{
                      backgroundColor: activeTheme.secondary,
                      borderColor: activeTheme.borderSubtle,
                      color: activeTheme.textPrimary
                    }}
                  >
                    {item === 'Layout' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => { setIsSidebarOpen((s) => !s); setActiveMenu(null); }}
                          className="w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between hover:bg-white/[0.06] cursor-pointer text-left"
                        >
                          <span>Explorer Sidebar</span>
                          <span className="text-[10px] opacity-60">Ctrl+B</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { setIsSplitView((s) => !s); setActiveMenu(null); }}
                          className="w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between hover:bg-white/[0.06] cursor-pointer text-left"
                        >
                          <span>Map + Code Split</span>
                          <span className="text-[10px] opacity-60">{isSplitView ? 'ON' : 'OFF'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { setIsTerminalOpen((t) => !t); setActiveMenu(null); }}
                          className="w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between hover:bg-white/[0.06] cursor-pointer text-left"
                        >
                          <span>Bottom Console</span>
                          <span className="text-[10px] opacity-60">Ctrl+`</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => { startSimulationAndSpawning(); setActiveMenu(null); }}
                          className="w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between hover:bg-white/[0.06] cursor-pointer text-left"
                        >
                          <span>Re-sync Spatial Universe</span>
                          <span className="text-[10px] opacity-60">F5</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { controlsRef.current?.resetView?.(); setActiveMenu(null); }}
                          className="w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between hover:bg-white/[0.06] cursor-pointer text-left"
                        >
                          <span>Reset Camera</span>
                          <span className="text-[10px] opacity-60">Ctrl+0</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Center: Authentic Omni-Search Pill (CommandPalette.jsx) */}
        <div ref={searchRef} className="relative z-[220] hidden md:flex flex-col items-center">
          <div
            onClick={() => setIsSearchOpen(true)}
            className={`h-[26px] px-2.5 rounded-lg flex items-center gap-2 border transition-all duration-200 cursor-pointer ${
              isSearchOpen ? 'w-[340px]' : 'w-[260px]'
            }`}
            style={{
              backgroundColor: isSearchOpen ? activeTheme.background : activeTheme.surface,
              borderColor: isSearchOpen ? activeTheme.accent : activeTheme.border,
              color: activeTheme.textMuted
            }}
          >
            <Search size={12} style={{ color: isSearchOpen ? activeTheme.accent : activeTheme.textMuted }} />
            {isSearchOpen ? (
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setIsSearchOpen(false);
                  if (e.key === 'Enter' && filteredSearchNodes[0]) {
                    controlsRef.current?.warpToNode?.(filteredSearchNodes[0].id);
                    setSelectedNode(filteredSearchNodes[0]);
                    setIsSearchOpen(false);
                  }
                }}
                placeholder="Search nodes, files, symbols..."
                className="w-full bg-transparent text-[11px] font-mono outline-none"
                style={{ color: activeTheme.textBright }}
              />
            ) : (
              <div className="flex-1 flex items-center justify-between min-w-0">
                <span className="text-[11px] font-mono">Search</span>
                <kbd
                  className="text-[9.5px] font-mono px-1 rounded border opacity-75"
                  style={{
                    backgroundColor: activeTheme.secondary,
                    borderColor: activeTheme.border
                  }}
                >
                  Ctrl K
                </kbd>
              </div>
            )}
          </div>

          {isSearchOpen && (
            <div
              className="absolute top-full mt-1.5 w-[340px] rounded-xl border shadow-2xl p-1.5 font-mono text-[11px] z-[260]"
              style={{
                backgroundColor: activeTheme.secondary,
                borderColor: activeTheme.border,
                color: activeTheme.textPrimary
              }}
            >
              <div className="px-2 py-1 text-[9.5px] uppercase tracking-wider opacity-60">
                Warp to Spatial Node
              </div>
              {filteredSearchNodes.map((n) => {
                const dotColor = n.risk === 'high'
                  ? '#ef4444'
                  : n.risk === 'medium'
                    ? '#f59e0b'
                    : n.nodeType === 'folder'
                      ? '#e4ef61'
                      : n.nodeType === 'file'
                        ? '#3b82f6'
                        : '#8b5cf6';
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      controlsRef.current?.warpToNode?.(n.id);
                      setSelectedNode(n);
                      setIsSearchOpen(false);
                    }}
                    className="w-full px-2 py-1.5 rounded-lg flex items-center justify-between hover:bg-white/[0.06] transition-colors cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: dotColor }} />
                      <span className="truncate">{n.label}</span>
                    </div>
                    <span className="text-[9.5px] opacity-50 shrink-0 ml-2">{n.nodeType}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Split Actions + Native Windows Controls */}
        <div className="flex items-center h-full">
          <div className="flex items-center gap-0.5 pr-1.5">
            <button
              type="button"
              onClick={startSimulationAndSpawning}
              className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-white/[0.06] transition-colors cursor-pointer"
              style={{ color: activeTheme.textMuted }}
              title="Re-emit Spatial Universe"
            >
              <Plus size={14} strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={() => setIsSplitView((s) => !s)}
              className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-white/[0.06] transition-colors cursor-pointer"
              style={{ color: isSplitView ? activeTheme.accent : activeTheme.textMuted }}
              title="Toggle Split Map + Code"
            >
              <Columns2 size={14} strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={() => setIsTerminalOpen((t) => !t)}
              className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-white/[0.06] transition-colors cursor-pointer"
              style={{ color: isTerminalOpen ? activeTheme.textPrimary : activeTheme.textMuted }}
              title="Toggle Bottom Console"
            >
              <Rows2 size={14} strokeWidth={1.8} />
            </button>
          </div>

          <div className="flex items-center h-full border-l" style={{ borderColor: activeTheme.border }}>
            <button
              type="button"
              className="w-10 h-full flex items-center justify-center hover:bg-white/[0.06] transition-colors cursor-pointer"
              style={{ color: activeTheme.textMuted }}
              title="Minimize"
            >
              <Minus size={13} />
            </button>
            <button
              type="button"
              className="w-10 h-full flex items-center justify-center hover:bg-white/[0.06] transition-colors cursor-pointer"
              style={{ color: activeTheme.textMuted }}
              title="Maximize"
            >
              <Square size={11} />
            </button>
            <button
              type="button"
              className="w-10 h-full flex items-center justify-center hover:bg-[#e81123] hover:text-white transition-colors cursor-pointer"
              style={{ color: activeTheme.textMuted }}
              title="Close"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* 2. WORKSPACE BODY: ActivityBar + Sidebar + Modular Panes */}
      <div className="flex-1 flex overflow-hidden relative min-h-0">
        {/* Frameless ActivityBar (Exact match to ActivityBar.jsx) */}
        <div
          className="w-12 h-full border-r flex flex-col items-center justify-between py-2.5 shrink-0 z-40 select-none transition-colors duration-150"
          style={{
            backgroundColor: activeTheme.secondary,
            borderColor: activeTheme.border
          }}
        >
          <div className="flex flex-col gap-2 w-full items-center">
            <button
              type="button"
              onClick={() => {
                if (!isSidebarOpen) {
                  setIsSidebarOpen(true);
                  setActiveSidebarView('explorer');
                } else if (activeSidebarView === 'explorer') {
                  setIsSidebarOpen(false);
                } else {
                  setActiveSidebarView('explorer');
                }
              }}
              className="neuron-activity-btn"
              style={{
                color: isSidebarOpen && activeSidebarView === 'explorer' ? activeTheme.accent : activeTheme.textMuted
              }}
              title="Explorer (Ctrl+B)"
            >
              <Files
                size={19}
                strokeWidth={isSidebarOpen && activeSidebarView === 'explorer' ? 2.2 : 1.65}
                className="neuron-activity-icon"
              />
            </button>

            <button
              type="button"
              onClick={() => {
                if (!isSidebarOpen) {
                  setIsSidebarOpen(true);
                  setActiveSidebarView('git');
                } else if (activeSidebarView === 'git') {
                  setIsSidebarOpen(false);
                } else {
                  setActiveSidebarView('git');
                }
              }}
              className="neuron-activity-btn"
              style={{
                color: isSidebarOpen && activeSidebarView === 'git' ? activeTheme.accent : activeTheme.textMuted
              }}
              title="Source Control"
            >
              <GitBranch
                size={19}
                strokeWidth={isSidebarOpen && activeSidebarView === 'git' ? 2.2 : 1.65}
                className="neuron-activity-icon"
              />
              <span
                className="absolute -top-0.5 -right-0.5 px-1 min-w-[15px] h-[15px] rounded-full text-[9px] font-mono font-semibold text-white flex items-center justify-center"
                style={{
                  backgroundColor: activeTheme.accent,
                  border: `1.5px solid ${activeTheme.secondary}`
                }}
              >
                3
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!isSidebarOpen) {
                  setIsSidebarOpen(true);
                  setActiveSidebarView('ai');
                } else if (activeSidebarView === 'ai') {
                  setIsSidebarOpen(false);
                } else {
                  setActiveSidebarView('ai');
                }
              }}
              className="neuron-activity-btn"
              style={{
                color: isSidebarOpen && activeSidebarView === 'ai' ? activeTheme.accent : activeTheme.textMuted
              }}
              title="Agent (Ctrl+Shift+A)"
            >
              <Brain
                size={19}
                strokeWidth={isSidebarOpen && activeSidebarView === 'ai' ? 2.2 : 1.65}
                className="neuron-activity-icon"
              />
            </button>
          </div>

          <div className="flex flex-col gap-2 w-full items-center relative">
            <div className="relative">
              <button
                ref={themeButtonRef}
                type="button"
                onClick={() => setIsThemePickerOpen((o) => !o)}
                className="neuron-activity-btn"
                style={{ color: isThemePickerOpen ? activeTheme.accent : activeTheme.textMuted }}
                title="Color Themes"
              >
                <Palette size={19} strokeWidth={1.65} className="neuron-activity-icon" />
              </button>

              {isThemePickerOpen && (
                <div
                  ref={themePopoverRef}
                  className="absolute left-14 bottom-0 z-[250] flex items-center gap-2 px-2.5 py-1.5 rounded-full border shadow-2xl backdrop-blur-xl select-none"
                  style={{
                    backgroundColor: activeTheme.surface,
                    borderColor: activeTheme.border,
                    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.45)'
                  }}
                >
                  {Object.entries(THEMES_MAP).map(([id, t]) => {
                    const isSelected = activeThemeId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setActiveThemeId(id);
                          setIsThemePickerOpen(false);
                        }}
                        className={`w-5 h-5 rounded-full cursor-pointer transition-transform hover:scale-115 relative flex items-center justify-center shrink-0 ${
                          isSelected ? 'ring-2 ring-offset-1 scale-105' : 'opacity-80 hover:opacity-100'
                        }`}
                        style={{
                          backgroundColor: t.circleColor,
                          border: `1.5px solid ${t.circleBorder}`
                        }}
                        title={t.name}
                      >
                        {isSelected && (
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: t.isDark ? '#ffffff' : '#000000' }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              className="neuron-activity-btn"
              style={{ color: activeTheme.textMuted }}
              title="Preferences (Ctrl+,)"
            >
              <Settings size={19} strokeWidth={1.65} className="neuron-activity-icon" />
            </button>

            <button
              type="button"
              className="neuron-activity-btn"
              style={{ color: activeTheme.textMuted }}
              title="Developer Profile"
            >
              <User size={19} strokeWidth={1.65} className="neuron-activity-icon" />
            </button>
          </div>
        </div>

        {/* Left Sidebar (Explorer / Git / AI matching Sidebar.jsx) */}
        {isSidebarOpen && (
          <div
            className="hidden sm:flex w-48 lg:w-52 border-r flex-col shrink-0 text-left overflow-hidden select-none transition-colors duration-150"
            style={{
              backgroundColor: activeTheme.secondary,
              borderColor: activeTheme.border,
              color: activeTheme.textPrimary
            }}
          >
            {activeSidebarView === 'explorer' ? (
              <>
                <div
                  className="h-8 px-3 text-[11px] font-mono font-medium tracking-wide flex items-center justify-between shrink-0 border-b"
                  style={{ borderColor: activeTheme.border }}
                >
                  <span className="font-medium tracking-wide" style={{ color: activeTheme.textPrimary }}>Explorer</span>
                  <div className="flex items-center gap-0.5">
                    <button type="button" className="p-1 rounded hover:bg-white/[0.06] cursor-pointer" style={{ color: activeTheme.textMuted }} title="New File">
                      <FilePlus size={13} />
                    </button>
                    <button type="button" className="p-1 rounded hover:bg-white/[0.06] cursor-pointer" style={{ color: activeTheme.textMuted }} title="New Folder">
                      <FolderPlus size={13} />
                    </button>
                    <button type="button" onClick={startSimulationAndSpawning} className="p-1 rounded hover:bg-white/[0.06] cursor-pointer" style={{ color: activeTheme.textMuted }} title="Resync Universe">
                      <RefreshCw size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenFolders({ neuron: true, backend: false, frontend: false })}
                      className="p-1 rounded hover:bg-white/[0.06] cursor-pointer"
                      style={{ color: activeTheme.textMuted }}
                      title="Collapse Folders"
                    >
                      <ListCollapse size={13} />
                    </button>
                  </div>
                </div>

                {/* Root folder row (exact case "Neuron" + Folder icon) */}
                <div
                  onClick={() => setOpenFolders((p) => ({ ...p, neuron: !p.neuron }))}
                  className="h-[24px] px-2 text-[11px] font-mono font-medium flex items-center gap-1.5 shrink-0 hover:bg-white/[0.04] cursor-pointer transition-colors"
                  style={{ color: activeTheme.textPrimary }}
                >
                  {openFolders.neuron
                    ? <ChevronDown size={12} style={{ color: activeTheme.textMuted }} className="shrink-0" />
                    : <ChevronRight size={12} style={{ color: activeTheme.textMuted }} className="shrink-0" />}
                  <Folder size={13} style={{ color: activeTheme.folderIcon }} className="shrink-0" />
                  <span className="truncate font-medium">Neuron</span>
                </div>

                {openFolders.neuron && (
                  <div className="flex-1 overflow-y-auto pb-4 font-mono text-[11px]">
                    {/* backend */}
                    <div
                      onClick={() => setOpenFolders((p) => ({ ...p, backend: !p.backend }))}
                      className="h-[22px] relative flex items-center justify-between pr-2 cursor-pointer hover:bg-white/[0.04]"
                      style={{ paddingLeft: '20px' }}
                    >
                      <div style={{ left: '14px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                      <div className="flex items-center gap-1.5">
                        {openFolders.backend
                          ? <ChevronDown size={12} style={{ color: activeTheme.textMuted }} />
                          : <ChevronRight size={12} style={{ color: activeTheme.textMuted }} />}
                        <Folder size={13} style={{ color: activeTheme.folderIcon }} />
                        <span>backend</span>
                      </div>
                      <span className="text-[10px] text-amber-500 font-semibold">M</span>
                    </div>

                    {openFolders.backend && (
                      <>
                        <div
                          onClick={() => { setIsSplitView(true); setActiveCodeTab('parser'); }}
                          className={`h-[22px] relative flex items-center justify-between pr-2 cursor-pointer ${
                            activeCodeTab === 'parser' ? 'bg-white/[0.06]' : 'hover:bg-white/[0.04]'
                          }`}
                          style={{ paddingLeft: '34px' }}
                        >
                          <div style={{ left: '14px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                          <div style={{ left: '28px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="w-[13px] shrink-0" />
                            <FileCode2 size={13} style={{ color: activeCodeTab === 'parser' ? activeTheme.accent : activeTheme.textSecondary }} />
                            <span className="truncate text-amber-500">parser.py</span>
                          </div>
                          <span className="text-[10px] text-amber-500 font-semibold">M</span>
                        </div>

                        <div
                          onClick={() => { setIsSplitView(true); setActiveCodeTab('analyzer'); }}
                          className={`h-[22px] relative flex items-center justify-between pr-2 cursor-pointer ${
                            activeCodeTab === 'analyzer' ? 'bg-white/[0.06]' : 'hover:bg-white/[0.04]'
                          }`}
                          style={{ paddingLeft: '34px' }}
                        >
                          <div style={{ left: '14px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                          <div style={{ left: '28px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="w-[13px] shrink-0" />
                            <FileCode2 size={13} style={{ color: activeCodeTab === 'analyzer' ? activeTheme.accent : activeTheme.textSecondary }} />
                            <span className="truncate text-amber-500">analyzer.py</span>
                          </div>
                          <span className="text-[10px] text-amber-500 font-semibold">M</span>
                        </div>
                      </>
                    )}

                    {/* frontend */}
                    <div
                      onClick={() => setOpenFolders((p) => ({ ...p, frontend: !p.frontend }))}
                      className="h-[22px] relative flex items-center justify-between pr-2 cursor-pointer hover:bg-white/[0.04]"
                      style={{ paddingLeft: '20px' }}
                    >
                      <div style={{ left: '14px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                      <div className="flex items-center gap-1.5">
                        {openFolders.frontend
                          ? <ChevronDown size={12} style={{ color: activeTheme.textMuted }} />
                          : <ChevronRight size={12} style={{ color: activeTheme.textMuted }} />}
                        <Folder size={13} style={{ color: activeTheme.folderIcon }} />
                        <span>frontend</span>
                      </div>
                      <span className="text-[10px] text-amber-500 font-semibold">M</span>
                    </div>

                    {openFolders.frontend && (
                      <>
                        <div
                          onClick={() => setOpenFolders((p) => ({ ...p, frontendSrc: !p.frontendSrc }))}
                          className="h-[22px] relative flex items-center justify-between pr-2 cursor-pointer hover:bg-white/[0.04]"
                          style={{ paddingLeft: '34px' }}
                        >
                          <div style={{ left: '14px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                          <div style={{ left: '28px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                          <div className="flex items-center gap-1.5">
                            {openFolders.frontendSrc
                              ? <ChevronDown size={12} style={{ color: activeTheme.textMuted }} />
                              : <ChevronRight size={12} style={{ color: activeTheme.textMuted }} />}
                            <Folder size={13} style={{ color: activeTheme.folderIcon }} />
                            <span>src</span>
                          </div>
                        </div>

                        {openFolders.frontendSrc && (
                          <>
                            <div
                              onClick={() => setOpenFolders((p) => ({ ...p, frontendComponents: !p.frontendComponents }))}
                              className="h-[22px] relative flex items-center gap-1.5 pr-2 cursor-pointer hover:bg-white/[0.04]"
                              style={{ paddingLeft: '48px' }}
                            >
                              <div style={{ left: '14px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                              <div style={{ left: '28px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                              <div style={{ left: '42px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                              {openFolders.frontendComponents
                                ? <ChevronDown size={12} style={{ color: activeTheme.textMuted }} />
                                : <ChevronRight size={12} style={{ color: activeTheme.textMuted }} />}
                              <Folder size={13} style={{ color: activeTheme.folderIcon }} />
                              <span>components</span>
                            </div>

                            {openFolders.frontendComponents && (
                              <div
                                className="h-[22px] relative flex items-center gap-1.5 pr-2 cursor-pointer hover:bg-white/[0.04]"
                                style={{ paddingLeft: '62px' }}
                              >
                                <div style={{ left: '14px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                                <div style={{ left: '28px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                                <div style={{ left: '42px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                                <div style={{ left: '56px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                                <span className="w-[13px] shrink-0" />
                                <FileCode2 size={13} style={{ color: activeTheme.textSecondary }} />
                                <span className="truncate">PixiSpatialEngine.jsx</span>
                              </div>
                            )}

                            <div
                              onClick={() => { setIsSplitView(true); setActiveCodeTab('app'); }}
                              className={`h-[22px] relative flex items-center justify-between pr-2 cursor-pointer ${
                                activeCodeTab === 'app' ? 'bg-white/[0.07]' : 'hover:bg-white/[0.04]'
                              }`}
                              style={{ paddingLeft: '48px' }}
                            >
                              <div style={{ left: '14px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                              <div style={{ left: '28px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                              <div style={{ left: '42px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                              <div className="flex items-center gap-1.5 truncate">
                                <span className="w-[13px] shrink-0" />
                                <FileCode2 size={13} style={{ color: activeCodeTab === 'app' ? activeTheme.accent : activeTheme.textSecondary }} />
                                <span className="truncate" style={{ color: activeTheme.textBright }}>App.jsx</span>
                              </div>
                              <span className="text-[10px] text-amber-500 font-semibold">M</span>
                            </div>

                            <div
                              className="h-[22px] relative flex items-center gap-1.5 pr-2 cursor-pointer hover:bg-white/[0.04]"
                              style={{ paddingLeft: '48px' }}
                            >
                              <div style={{ left: '14px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                              <div style={{ left: '28px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                              <div style={{ left: '42px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                              <span className="w-[13px] shrink-0" />
                              <FileCode2 size={13} style={{ color: activeTheme.textSecondary }} />
                              <span className="truncate">index.css</span>
                            </div>
                          </>
                        )}
                      </>
                    )}

                    <div
                      className="h-[22px] relative flex items-center gap-1.5 pr-2 cursor-pointer hover:bg-white/[0.04]"
                      style={{ paddingLeft: '20px' }}
                    >
                      <div style={{ left: '14px', backgroundColor: activeTheme.border }} className="absolute top-0 bottom-0 w-[1px] opacity-55" />
                      <span className="w-[13px] shrink-0" />
                      <FileCode2 size={13} style={{ color: activeTheme.textSecondary }} />
                      <span className="truncate">README.md</span>
                    </div>
                  </div>
                )}
              </>
            ) : activeSidebarView === 'git' ? (
              <>
                <div className="h-8 px-3 text-[11px] font-mono font-medium flex items-center justify-between border-b" style={{ borderColor: activeTheme.border }}>
                  <span>Source Control</span>
                  <span className="text-[10px]" style={{ color: activeTheme.accent }}>main*</span>
                </div>
                <div className="p-2.5 space-y-1.5 font-mono text-[11px]">
                  {[
                    { name: 'App.jsx', status: 'M', tab: 'app' },
                    { name: 'parser.py', status: 'M', tab: 'parser' },
                    { name: 'analyzer.py', status: 'M', tab: 'analyzer' }
                  ].map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => { setIsSplitView(true); setActiveCodeTab(item.tab); }}
                      className="w-full px-2 py-1 rounded flex items-center justify-between hover:bg-white/[0.06] cursor-pointer text-left"
                    >
                      <span className="truncate text-amber-500">{item.name}</span>
                      <span className="text-[10px] text-amber-500 font-semibold">{item.status}</span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="h-8 px-3 text-[11px] font-mono font-medium flex items-center justify-between border-b" style={{ borderColor: activeTheme.border }}>
                  <span>AI Agent</span>
                  <span className="text-[10px]" style={{ color: activeTheme.textMuted }}>Local AI</span>
                </div>
                <div className="p-3 space-y-2.5 font-mono text-[11px] leading-relaxed" style={{ color: activeTheme.textSecondary }}>
                  <p>Louvain modularity active across <span style={{ color: activeTheme.textBright }}>6 nebulae</span>.</p>
                  <p>Click any orb in the Spatial Map to inspect ray-traced dependencies or double-click to open source.</p>
                </div>
              </>
            )}
          </div>
        )}

        {/* Center Modular Workspace + Bottom Terminal */}
        <div className="flex-1 flex flex-col relative overflow-hidden min-w-0 min-h-0" style={{ backgroundColor: activeTheme.background }}>
          {/* Upper Split Row: Spatial Map (+ Optional Split Code Editor) */}
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {/* LEFT PANE: SPATIAL MAP */}
            <div className="flex-1 flex flex-col min-w-0 min-h-0 relative" style={{ backgroundColor: activeTheme.background }}>
              {/* Map PaneHeader (Matches PaneHeader.jsx isMapPane) */}
              <div
                className="h-8 px-3 text-[11px] font-mono font-medium tracking-wide flex items-center justify-between shrink-0 border-b select-none"
                style={{
                  backgroundColor: activeTheme.secondary,
                  borderColor: activeTheme.border
                }}
              >
                <div className="flex items-center gap-2">
                  <span style={{ color: activeTheme.textPrimary }}>Spatial Map</span>
                  <span className="hidden sm:inline text-[10px] opacity-55" style={{ color: activeTheme.textMuted }}>
                    · {rendererMode}
                  </span>
                </div>

                {/* Minimalist Zoom / Labels / Refactor HUD */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowLabels((l) => !l)}
                    className="px-1.5 py-0.5 rounded text-[10px] font-mono flex items-center gap-1 hover:bg-white/[0.06] cursor-pointer transition-colors"
                    style={{ color: showLabels ? activeTheme.textBright : activeTheme.textMuted }}
                    title="Toggle Labels"
                  >
                    <Type size={11} />
                    <span className="hidden sm:inline">{showLabels ? 'Labels' : 'Hidden'}</span>
                  </button>

                  <div className="flex items-center rounded border" style={{ borderColor: activeTheme.border }}>
                    <button
                      type="button"
                      onClick={() => controlsRef.current?.zoomIn?.()}
                      className="p-1 hover:bg-white/[0.06] cursor-pointer"
                      style={{ color: activeTheme.textSecondary }}
                      title="Zoom In"
                    >
                      <ZoomIn size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() => controlsRef.current?.zoomOut?.()}
                      className="p-1 hover:bg-white/[0.06] cursor-pointer"
                      style={{ color: activeTheme.textSecondary }}
                      title="Zoom Out (triggers LOD merge)"
                    >
                      <ZoomOut size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() => controlsRef.current?.resetView?.()}
                      className="px-1.5 py-0.5 text-[10px] border-l hover:bg-white/[0.06] cursor-pointer"
                      style={{ borderColor: activeTheme.border, color: activeTheme.textMuted }}
                      title="Reset Zoom"
                    >
                      {zoomDisplay}%
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={startSimulationAndSpawning}
                    className="p-1 rounded hover:bg-white/[0.06] cursor-pointer"
                    style={{ color: activeTheme.textSecondary }}
                    title="Resync Universe"
                  >
                    <RotateCcw size={11} />
                  </button>
                </div>
              </div>

              {/* Spatial Map Top Legend Bar (Exact match to PaneContent.jsx lines 279-313) */}
              <div
                className="h-6 shrink-0 border-b px-3 flex items-center gap-3.5 text-[10.5px] font-mono select-none overflow-x-auto [&::-webkit-scrollbar]:hidden"
                style={{
                  backgroundColor: activeTheme.background,
                  borderColor: activeTheme.border,
                  color: activeTheme.textMuted
                }}
              >
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#e4ef61' }} />
                  <span>Folder</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#3b82f6' }} />
                  <span>File</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#8b5cf6' }} />
                  <span>Function</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#f59e0b' }} />
                  <span>Medium Risk</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#ef4444' }} />
                  <span>High Risk</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#9f00ad' }} />
                  <span>Call Edge</span>
                </div>
              </div>

              {/* PixiJS WebGPU/WebGL Canvas */}
              <div
                className="relative flex-1 w-full min-h-0 overflow-hidden"
                onPointerDown={() => setIsCanvasFocused(true)}
              >
                <HeroPixiCanvas
                  simDataRef={simDataRef}
                  minimapCanvasRef={minimapCanvasRef}
                  controlsRef={controlsRef}
                  activeTheme={activeTheme}
                  showLabels={showLabels}
                  selectedNodeId={selectedNode?.id || null}
                  hoveredNodeId={hoveredNode?.id || null}
                  isCanvasFocused={isCanvasFocused}
                  onNodeSelect={setSelectedNode}
                  onNodeHover={setHoveredNode}
                  onNodeDoubleClick={handleNodeDoubleClick}
                  onDragStart={handleDragStart}
                  onDragMove={handleDragMove}
                  onDragEnd={handleDragEnd}
                  onZoomChange={setZoomDisplay}
                  onScrollWithoutFocus={handleScrollWithoutFocus}
                  onRendererReady={setRendererMode}
                />

                {/* Real-time 60fps Spatial Minimap (Exact match to SpatialMinimap.jsx: 136x84, sharp rect) */}
                <div
                  className="absolute bottom-3 right-3 z-30 border rounded-none overflow-hidden pointer-events-none select-none flex items-center justify-center"
                  style={{
                    width: '136px',
                    height: '84px',
                    backgroundColor: activeTheme.surface,
                    borderColor: activeTheme.border
                  }}
                >
                  <canvas
                    ref={minimapCanvasRef}
                    style={{ width: '136px', height: '84px', display: 'block' }}
                  />
                </div>

                {/* Scroll Hint Toast */}
                {showScrollHint && (
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 pointer-events-none z-30">
                    <div className="px-3 py-1 bg-black/85 backdrop-blur border border-white/15 rounded-full text-[11px] font-mono text-slate-300 shadow-xl flex items-center gap-1.5">
                      <span className="px-1 py-0.2 bg-white/10 rounded text-[10px] text-slate-200">Ctrl</span>
                      <span>+ scroll to zoom graph (zoom out for LOD merge)</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT PANE: SPLIT CODE EDITOR (Matches ide_spatial_map.png) */}
            {isSplitView && (
              <div
                className="hidden lg:flex w-[44%] flex-col border-l min-w-0 min-h-0"
                style={{ borderColor: activeTheme.border, backgroundColor: activeTheme.background }}
              >
                {/* PaneHeader with .neuron-tab-card */}
                <div
                  className="h-8 shrink-0 flex items-stretch justify-between select-none"
                  style={{ backgroundColor: activeTheme.secondary }}
                >
                  <div className="h-full flex items-stretch overflow-x-auto [&::-webkit-scrollbar]:hidden">
                    {['app', 'parser', 'analyzer'].map((tabKey) => {
                      const isActive = activeCodeTab === tabKey;
                      const fileMeta = CODE_FILES[tabKey];
                      return (
                        <button
                          key={tabKey}
                          type="button"
                          onClick={() => setActiveCodeTab(tabKey)}
                          className={`neuron-tab-card pl-3 pr-2.5 font-mono cursor-pointer shrink-0 group ${
                            isActive ? 'neuron-tab-card-active' : 'neuron-tab-card-inactive'
                          }`}
                        >
                          <FileCode2
                            size={12}
                            className="mr-1.5 shrink-0"
                            style={{ color: isActive ? activeTheme.accent : activeTheme.textMuted }}
                          />
                          <span className="truncate">{fileMeta.name}</span>
                          <X
                            size={10}
                            className="ml-2 opacity-50 group-hover:opacity-100"
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsSplitView(false);
                            }}
                          />
                        </button>
                      );
                    })}
                    <div className="flex-grow h-full border-b" style={{ borderColor: activeTheme.border }} />
                  </div>

                  <div
                    className="flex items-center gap-1 pr-2 border-b shrink-0"
                    style={{ borderColor: activeTheme.border, color: activeTheme.textSecondary }}
                  >
                    <button
                      type="button"
                      onClick={startSimulationAndSpawning}
                      className="w-6 h-6 flex items-center justify-center rounded hover:bg-white/[0.06] cursor-pointer"
                      title="Run in Output (F5)"
                    >
                      <Play size={12} strokeWidth={2} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsTerminalOpen(true)}
                      className="w-6 h-6 flex items-center justify-center rounded hover:bg-white/[0.06] cursor-pointer"
                      title="Run in Terminal"
                    >
                      <Terminal size={12} strokeWidth={2} />
                    </button>
                  </div>
                </div>

                {/* Breadcrumb bar */}
                <div
                  className="h-6 shrink-0 border-b px-3 flex items-center gap-1.5 text-[11px] font-mono select-none"
                  style={{
                    backgroundColor: activeTheme.background,
                    borderColor: activeTheme.border,
                    color: activeTheme.textMuted
                  }}
                >
                  {activeFileObj.breadcrumb.map((part, idx) => (
                    <span key={part} className="flex items-center gap-1.5">
                      {idx > 0 && <span className="opacity-50">&gt;</span>}
                      <span style={{ color: idx === activeFileObj.breadcrumb.length - 1 ? activeTheme.textPrimary : activeTheme.textMuted }}>
                        {part}
                      </span>
                    </span>
                  ))}
                </div>

                {/* Code Viewport */}
                <div
                  className="flex-1 overflow-y-auto p-3 font-mono text-[11.5px] leading-5 select-text"
                  style={{ backgroundColor: activeTheme.background }}
                >
                  {activeFileObj.lines.map((line) => (
                    <div key={line.n} className="flex">
                      <span
                        className="w-7 text-right mr-4 select-none shrink-0 opacity-45"
                        style={{ color: activeTheme.textMuted }}
                      >
                        {line.n}
                      </span>
                      <span className="whitespace-pre">
                        {line.parts.map((part, pIdx) => (
                          <span key={pIdx} style={{ color: getTokenColor(part.c) }}>
                            {part.t}
                          </span>
                        ))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* BOTTOM CONSOLE PANEL (Matches TerminalPanel.jsx + PaneHeader.jsx) */}
          {isTerminalOpen && (
            <div
              className="h-24 shrink-0 border-t flex flex-col font-mono text-xs select-none"
              style={{
                backgroundColor: activeTheme.background,
                borderColor: activeTheme.border,
                color: activeTheme.textPrimary
              }}
            >
              <div
                className="h-7 shrink-0 flex items-stretch justify-between"
                style={{ backgroundColor: activeTheme.secondary }}
              >
                <div className="flex items-stretch h-full">
                  {[
                    { id: 'output', label: 'Output' },
                    { id: 'terminal', label: 'Terminal' },
                    { id: 'input', label: 'Input' }
                  ].map((tab) => {
                    const isActive = activeTerminalTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTerminalTab(tab.id)}
                        className={`neuron-tab-card px-3 font-mono cursor-pointer shrink-0 ${
                          isActive ? 'neuron-tab-card-active' : 'neuron-tab-card-inactive'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                  <div className="flex-grow h-full border-b" style={{ borderColor: activeTheme.border }} />
                </div>

                <div className="flex items-center pr-2 gap-1 border-b" style={{ borderColor: activeTheme.border }}>
                  <button
                    type="button"
                    onClick={() => setTerminalHistory([])}
                    className="p-1 hover:text-red-400 transition-colors cursor-pointer"
                    style={{ color: activeTheme.textMuted }}
                    title="Clear Terminal"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-3 py-1.5 text-[11px] font-mono space-y-1">
                {activeTerminalTab === 'terminal' ? (
                  <>
                    {terminalHistory.map((item, idx) => (
                      <div key={idx} className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold" style={{ color: activeTheme.accent }}>D:\Neuron&gt;</span>
                          <span>{item.cmd}</span>
                        </div>
                        {item.stdout && (
                          <pre className="whitespace-pre-wrap text-[10.5px]" style={{ color: activeTheme.textSecondary }}>
                            {item.stdout}
                          </pre>
                        )}
                      </div>
                    ))}
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold shrink-0" style={{ color: activeTheme.accent }}>D:\Neuron&gt;</span>
                      <input
                        type="text"
                        value={terminalInput}
                        onChange={(e) => setTerminalInput(e.target.value)}
                        onKeyDown={handleTerminalSubmit}
                        placeholder="Type 'git status' or 'help'..."
                        className="flex-1 bg-transparent outline-none text-[11px] font-mono"
                        style={{ color: activeTheme.textBright }}
                      />
                    </div>
                  </>
                ) : activeTerminalTab === 'output' ? (
                  <div className="space-y-0.5 text-[10.5px]" style={{ color: activeTheme.textSecondary }}>
                    <div style={{ color: activeTheme.accent }}>[Neuron Engine] Spatial Graph synchronized · 43 nodes · 52 links</div>
                    <div>[{rendererMode}] Louvain community nebulae blurred at 35px · 4-stage LOD active</div>
                  </div>
                ) : (
                  <div className="text-[10.5px]" style={{ color: activeTheme.textMuted }}>
                    Standard input stream idle (stdin attached on process run)
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. STATUS BAR (Exact match to StatusBar.jsx) */}
      <div
        className="h-6 shrink-0 border-t flex items-center justify-between px-3 text-[11px] font-mono select-none z-50"
        style={{
          backgroundColor: activeTheme.secondary,
          borderColor: activeTheme.border,
          color: activeTheme.textSecondary
        }}
      >
        <div className="flex items-center gap-2 overflow-hidden">
          <button
            type="button"
            onClick={() => controlsRef.current?.resetView?.()}
            className="hover:text-[var(--ide-text-bright)] transition-colors cursor-pointer"
            title="Center Spatial Map on Active Bridges"
          >
            3 bridges
          </button>
          <span className="opacity-40">·</span>
          <span>{NEURON_GRAPH_DATA.nodes.length} nodes · {NEURON_GRAPH_DATA.edges.length} links</span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 text-[10px]">
          <div className="flex items-center gap-1.5">
            <GitBranch size={11} style={{ color: activeTheme.accent }} />
            <span>
              Neuron / main <span className="text-amber-500">(3*)</span>
            </span>
          </div>
          <span className="opacity-40">·</span>
          <div className="flex items-center gap-1">
            <CheckCircle2 size={10} className="text-emerald-500" />
            <span>Saved</span>
          </div>
          <span className="opacity-40 hidden sm:inline">·</span>
          <button
            type="button"
            onClick={() => setRefactorOn((r) => !r)}
            className="hidden sm:flex items-center gap-1 cursor-pointer"
          >
            <span style={{ color: activeTheme.textMuted }}>Refactor:</span>
            <span className="font-semibold" style={{ color: refactorOn ? activeTheme.accent : activeTheme.textMuted }}>
              {refactorOn ? 'ON' : 'OFF'}
            </span>
          </button>
          <span className="opacity-40 hidden md:inline">·</span>
          <span className="hidden md:inline" style={{ color: activeTheme.textMuted }}>
            Blast Protection: <span className="font-semibold" style={{ color: activeTheme.accent }}>ON</span>
          </span>
          <span className="opacity-40 hidden lg:inline">·</span>
          <span className="hidden lg:inline">Ln 12, Col 1</span>
          <span className="opacity-40 hidden sm:inline">·</span>
          <span className="hidden sm:inline" style={{ color: activeTheme.textMuted }}>UTF-8</span>
          <span className="opacity-40">·</span>
          <span>{isSplitView ? activeFileObj.lang : 'Map'}</span>
          <span className="opacity-40">·</span>
          <div className="relative flex items-center">
            <Bell size={11} style={{ color: activeTheme.textMuted }} />
          </div>
        </div>
      </div>
    </div>
  );
}
