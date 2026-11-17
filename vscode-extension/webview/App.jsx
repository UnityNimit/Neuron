// vscode-extension/webview/App.jsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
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
  const [searchQuery, setSearchQuery] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('neuron-vscode-settings');
      return saved ? { ...FACTORY_SETTINGS, ...JSON.parse(saved) } : FACTORY_SETTINGS;
    } catch {
      return FACTORY_SETTINGS;
    }
  });

  // Activate WebGPU/D3 Pure-RAM Physics Simulation
  const { simDataRef, onDragStart, onDragMove, onDragEnd } = usePhysicsEngine(
    graphData.nodes,
    graphData.edges,
    true,
    settings.physicsSimulation ?? true,
    1.0,
    settings
  );

  // Initial Handshake with VS Code Extension Host
  useEffect(() => {
    if (vscodeApi) {
      vscodeApi.postMessage({ command: 'READY' });
    }

    const handleMessage = (event) => {
      const msg = event.data;
      if (!msg) return;

      switch (msg.type) {
        case 'GRAPH_DATA': {
          if (msg.data) {
            setGraphData({
              nodes: msg.data.nodes || [],
              edges: msg.data.edges || [],
              stats: msg.data.stats || null
            });
          }
          break;
        }
        case 'ACTIVE_FILE_CHANGED': {
          setActiveFilePath(msg.filePath || null);
          break;
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Update a Setting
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

  // Reset to Defaults
  const resetDefaults = useCallback(() => {
    setSettings(FACTORY_SETTINGS);
    try {
      localStorage.setItem('neuron-vscode-settings', JSON.stringify(FACTORY_SETTINGS));
    } catch {}
  }, []);

  // Handle Node Click -> Instant Jump in VS Code Editor (Split-screen)
  const handleNodeClick = useCallback((node) => {
    if (!node) {
      setSelectedNodeId(null);
      return;
    }
    setSelectedNodeId(node.id);
    const filePath = node.data?.filePath || node.filePath;
    const line = node.data?.line || 1;
    const col = node.data?.col || 0;

    if (filePath && vscodeApi && node.nodeType !== 'folder') {
      vscodeApi.postMessage({
        command: 'OPEN_SYMBOL',
        filePath,
        line,
        col
      });
    }
  }, []);

  // Refresh Graph Request
  const handleRefresh = useCallback(() => {
    if (vscodeApi) {
      vscodeApi.postMessage({ command: 'REFRESH_GRAPH' });
    }
  }, []);

  const canvasRef = useRef(null);

  const handleCenter = useCallback(() => {
    // Handled by PixiSpatialCanvas center method
    window.dispatchEvent(new CustomEvent('neuron-center-camera'));
  }, []);

  return (
    <div className="spatial-root relative w-full h-full overflow-hidden select-none">
      {/* Top Floating Spatial Controls */}
      <SpatialControls
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        stats={graphData.stats}
        onCenter={handleCenter}
        onRefresh={handleRefresh}
        onToggleSettings={() => setIsSettingsOpen((prev) => !prev)}
        isSettingsOpen={isSettingsOpen}
      />

      {/* Main PixiJS WebGPU Canvas */}
      <PixiSpatialCanvas
        simDataRef={simDataRef}
        onDragStart={onDragStart}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
        onNodeClick={handleNodeClick}
        activeFilePath={activeFilePath}
        selectedNodeId={selectedNodeId}
        searchQuery={searchQuery}
        settings={settings}
        stats={graphData.stats}
      />

      {/* Slide-out Physics Settings Drawer */}
      <PhysicsSettingsDrawer
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSetting={updateSetting}
        onResetDefaults={resetDefaults}
      />
    </div>
  );
}
