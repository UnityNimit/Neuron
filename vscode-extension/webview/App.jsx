// vscode-extension/webview/App.jsx
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import PixiSpatialCanvas from './canvas/PixiSpatialCanvas';
import SpatialControls from './components/SpatialControls';
import PhysicsSettingsDrawer, { FACTORY_SETTINGS } from './components/PhysicsSettingsDrawer';
import { usePhysicsEngine } from './hooks/usePhysicsEngine';

// Acquire VS Code API safely
let vscodeApi = null;
try {
  if (typeof acquireVsCodeApi === 'function') {
    vscodeApi = acquireVsCodeApi();
  }
} catch {
  // Browser preview mode fallback
}

export default function App() {
  const [graphData, setGraphData] = useState({ nodes: [], edges: [], stats: null });
  const [activeFilePath, setActiveFilePath] = useState(null);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [hoveredNodeId, setHoveredNodeId] = useState(null);
  const [warpTargetNodeId, setWarpTargetNodeId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Track minimalist calculation progress across AST scanning + initial orbital physics emission
  const [scanState, setScanState] = useState({ active: true, progress: 8, detail: 'Initializing...' });
  const [spawnRatio, setSpawnRatio] = useState(0);

  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('neuron-vscode-settings');
      return saved ? { ...FACTORY_SETTINGS, ...JSON.parse(saved) } : FACTORY_SETTINGS;
    } catch {
      return FACTORY_SETTINGS;
    }
  });

  // Activate WebGPU/WebGL D3 Pure-RAM Physics Simulation
  const { simDataRef, onDragStart, onDragMove, onDragEnd } = usePhysicsEngine(
    graphData.nodes,
    graphData.edges,
    true,
    settings.physicsSimulation ?? true,
    settings.spatialAnimationSpeed ?? 1.0,
    settings
  );

  // Initial Handshake & Extension Host Messages
  useEffect(() => {
    if (vscodeApi) {
      vscodeApi.postMessage({ command: 'READY' });
    }

    const handleMessage = (event) => {
      const msg = event.data;
      if (!msg) return;

      switch (msg.type) {
        case 'SCAN_STATUS': {
          setScanState({
            active: !!msg.active,
            progress: typeof msg.progress === 'number' ? msg.progress : 0,
            detail: msg.detail || ''
          });
          break;
        }
        case 'GRAPH_DATA': {
          if (msg.data) {
            setGraphData({
              nodes: msg.data.nodes || [],
              edges: msg.data.edges || [],
              stats: msg.data.stats || null
            });
            setScanState((prev) => ({
              active: (msg.data.nodes || []).length > 0,
              progress: (msg.data.nodes || []).length > 0 ? 85 : 100,
              detail: (msg.data.nodes || []).length > 0 ? 'Calculating spatial orbits...' : ''
            }));
          }
          break;
        }
        case 'ACTIVE_FILE_CHANGED': {
          setActiveFilePath(msg.filePath || null);
          break;
        }
        case 'PANEL_VISIBLE': {
          window.dispatchEvent(new CustomEvent('neuron-panel-visible'));
          break;
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Poll spawning completion at ~15 Hz ONLY while graph is actively calculating initial layout
  useEffect(() => {
    if (!scanState.active && simDataRef.current?.isSpawningComplete) return;

    const timer = setInterval(() => {
      const sim = simDataRef.current;
      if (!sim) return;
      const total = sim.nodes?.length || 0;
      const activeCount = sim.activeNodeCount || 0;

      if (total > 0) {
        const ratio = Math.min(1, activeCount / total);
        setSpawnRatio(ratio);
      }

      if (sim.isSpawningComplete && scanState.progress >= 80) {
        setScanState({ active: false, progress: 100, detail: '' });
      }
    }, 65);

    return () => clearInterval(timer);
  }, [scanState.active, scanState.progress, simDataRef]);

  // Combined smooth percentage (0..82% AST scan + 82..100% spatial spawning/calculation)
  const calcState = useMemo(() => {
    const isCalculating = scanState.active || (!simDataRef.current?.isSpawningComplete && graphData.nodes.length > 0);
    if (!isCalculating) {
      return { active: false, progress: 100 };
    }
    const base = Math.min(84, scanState.progress || 0);
    const totalPct = scanState.progress >= 84
      ? Math.round(84 + spawnRatio * 16)
      : Math.round(base);
    return { active: true, progress: Math.max(4, Math.min(99, totalPct)) };
  }, [scanState, spawnRatio, graphData.nodes.length, simDataRef]);

  // O(1) Adjacency Cache for Hover Focus-Ray (Identical to frontend/src/App.jsx)
  const adjLists = useMemo(() => {
    const hierarchyAdj = {};
    const callAdjForward = {};
    const callAdjBackward = {};

    (graphData.edges || []).forEach(e => {
      const srcId = typeof e.source === 'object' ? String(e.source.id) : String(e.source);
      const tgtId = typeof e.target === 'object' ? String(e.target.id) : String(e.target);
      const edgeId = e.id || `edge-${srcId}-${tgtId}-${e.type || 'hierarchy'}`;

      if (e.type === 'hierarchy') {
        if (!hierarchyAdj[srcId]) hierarchyAdj[srcId] = [];
        if (!hierarchyAdj[tgtId]) hierarchyAdj[tgtId] = [];
        hierarchyAdj[srcId].push({ id: tgtId, edgeId });
        hierarchyAdj[tgtId].push({ id: srcId, edgeId });
      } else {
        if (!callAdjForward[srcId]) callAdjForward[srcId] = [];
        if (!callAdjBackward[tgtId]) callAdjBackward[tgtId] = [];
        callAdjForward[srcId].push({ id: tgtId, edgeId });
        callAdjBackward[tgtId].push({ id: srcId, edgeId });
      }
    });

    return { hierarchyAdj, callAdjForward, callAdjBackward };
  }, [graphData.edges]);

  // BFS Pathfinding for WebGPU/WebGL Focus-Ray on Hover
  const activeRay = useMemo(() => {
    if (!hoveredNodeId) return null;

    const activeN = new Set([hoveredNodeId]);
    const activeE = new Set();
    const { hierarchyAdj, callAdjForward, callAdjBackward } = adjLists;

    (hierarchyAdj[hoveredNodeId] || []).forEach(n => {
      activeN.add(n.id);
      activeE.add(n.edgeId);
    });

    const trace = (startId, adjMap) => {
      const queue = [startId];
      const visited = new Set([startId]);
      while (queue.length > 0) {
        const curr = queue.shift();
        (adjMap[curr] || []).forEach(n => {
          if (!visited.has(n.id)) {
            visited.add(n.id);
            activeN.add(n.id);
            activeE.add(n.edgeId);
            queue.push(n.id);
          }
        });
      }
    };

    trace(hoveredNodeId, callAdjForward);
    trace(hoveredNodeId, callAdjBackward);

    return { activeN, activeE };
  }, [hoveredNodeId, adjLists]);

  const handleNodeHover = useCallback((isHovering, nodeId) => {
    setHoveredNodeId(isHovering ? nodeId : null);
  }, []);

  const updateSetting = useCallback((key, value) => {
    setSettings((prev) => {
      const next = { ...prev, [key]: value };
      try {
        localStorage.setItem('neuron-vscode-settings', JSON.stringify(next));
      } catch {}
      if (vscodeApi) {
        vscodeApi.postMessage({ command: 'SAVE_SETTING', key, value });
      }
      return next;
    });
  }, []);

  const resetDefaults = useCallback(() => {
    setSettings(FACTORY_SETTINGS);
    try {
      localStorage.setItem('neuron-vscode-settings', JSON.stringify(FACTORY_SETTINGS));
    } catch {}
  }, []);

  const openNodeInVSCode = useCallback((node) => {
    if (!node) return;
    const nType = node.data?.nodeType || node.nodeType;
    if (nType === 'folder') return;

    const filePath = node.data?.filePath || node.filePath;
    const line = node.data?.line || 1;
    const col = node.data?.col || 0;

    if (filePath && vscodeApi) {
      vscodeApi.postMessage({
        command: 'OPEN_SYMBOL',
        filePath,
        line,
        col
      });
    }
  }, []);

  const handleNodeClick = useCallback((node) => {
    if (!node) {
      setSelectedNodeId(null);
      return;
    }
    setSelectedNodeId(node.id);
    openNodeInVSCode(node);
  }, [openNodeInVSCode]);

  const handleNodeDoubleClick = useCallback((node) => {
    openNodeInVSCode(node);
  }, [openNodeInVSCode]);

  const handleSearchSubmit = useCallback(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !graphData.nodes?.length) return;
    const exact = graphData.nodes.find(n => (n.name || '').toLowerCase() === q);
    const partial = exact || graphData.nodes.find(n => (n.name || '').toLowerCase().includes(q));
    if (partial) {
      setSelectedNodeId(partial.id);
      setWarpTargetNodeId(partial.id);
    }
  }, [searchQuery, graphData.nodes]);

  const handleRefresh = useCallback(() => {
    setScanState({ active: true, progress: 6, detail: 'Refreshing...' });
    setSpawnRatio(0);
    if (vscodeApi) {
      vscodeApi.postMessage({ command: 'REFRESH_GRAPH' });
    }
  }, []);

  const handleCenter = useCallback(() => {
    window.dispatchEvent(new CustomEvent('neuron-center-camera'));
  }, []);

  return (
    <div className="spatial-root">
      {/* Top Minimal Obsidian Legend & Controls Bar (Matches Original IDE PaneContent) */}
      <SpatialControls
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={handleSearchSubmit}
        stats={graphData.stats}
        onCenter={handleCenter}
        onRefresh={handleRefresh}
        onToggleSettings={() => setIsSettingsOpen((prev) => !prev)}
        isSettingsOpen={isSettingsOpen}
        calcState={calcState}
      />

      {/* Main Viewport Container */}
      <div className="relative flex-1 w-full min-h-0 overflow-hidden">
        {/* Super Minimalistic 2px Progress Hairline Overlay */}
        <div
          className="absolute top-0 left-0 right-0 z-40 pointer-events-none transition-opacity duration-300"
          style={{ opacity: calcState.active ? 1 : 0 }}
        >
          <div className="neuron-loading-line-track">
            <div
              className="neuron-loading-line-fill"
              style={{ width: `${calcState.progress}%` }}
            />
            <div className="neuron-loading-line-bar" />
          </div>
        </div>

        {/* Main PixiJS Canvas */}
        <PixiSpatialCanvas
          simDataRef={simDataRef}
          activeRay={activeRay}
          warpTargetNodeId={warpTargetNodeId}
          onDragStart={onDragStart}
          onDragMove={onDragMove}
          onDragEnd={onDragEnd}
          onNodeClick={handleNodeClick}
          onNodeDoubleClick={handleNodeDoubleClick}
          onNodeHover={handleNodeHover}
          activeFilePath={activeFilePath}
          selectedNodeId={selectedNodeId}
          searchQuery={searchQuery}
          settings={settings}
        />

        {/* Obsidian Physics Settings Drawer */}
        <PhysicsSettingsDrawer
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          settings={settings}
          onUpdateSetting={updateSetting}
          onResetDefaults={resetDefaults}
        />
      </div>
    </div>
  );
}
