// vscode-extension/webview/canvas/PixiSpatialCanvas.jsx
import React, { useEffect, useRef, useState } from 'react';
import * as PIXI from 'pixi.js';
import { Viewport } from 'pixi-viewport';
import SpatialMinimap from '../components/SpatialMinimap';

export const THEME = {
  background: 0x121314,
  nodes: {
    folder: '#e4ef61',
    file: '#3b82f6',
    function: '#8b5cf6',
    highRisk: '#ef4444',
    mediumRisk: '#f59e0b'
  },
  sizes: {
    folder: 36,
    file: 18,
    function: 10
  },
  edges: {
    hierarchy: '#6d6d6d',
    call: '#9f00ad',
    hierarchyGlow: '#60a5fa',
    callGlow: '#ff0000',
    import: '#38bdf8',
    importGlow: '#67e8f9',
    network_bridge: '#00f0ff',
    opacityNormal: 0.45,
    opacityDimmed: 0.04,
    widthHierarchy: 1.0
  },
  nebula: {
    blurRadius: 35,
    padding: 80,
    strokeWidth: 80,
    fillOpacity: 0.08,
    strokeOpacity: 0.22,
    colors: [
      { fill: '#3b82f6', stroke: '#3b82f6' },
      { fill: '#a855f7', stroke: '#a855f7' },
      { fill: '#22c55e', stroke: '#22c55e' },
      { fill: '#ec4899', stroke: '#ec4899' },
      { fill: '#eab308', stroke: '#eab308' },
      { fill: '#f97316', stroke: '#f97316' }
    ]
  }
};

const hexToNumber = (hex) => {
  if (typeof hex === 'number') return hex;
  if (!hex) return 0xffffff;
  const clean = hex.replace('#', '').trim();
  const parsed = parseInt(clean, 16);
  return isNaN(parsed) ? 0xffffff : parsed;
};

const hashString01 = (str) => {
  if (!str) return 0.5;
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
};

// Andrew's Monotone Chain 2D Convex Hull for Dynamic ML Cluster Nebulas
const polygonHull = (points) => {
  if (!points || points.length < 3) return null;
  const sorted = points.slice().sort((a, b) => a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  upper.pop();
  lower.pop();
  const hull = lower.concat(upper);
  return hull.length >= 3 ? hull : null;
};

// Elastic bounce pop easing for celestial emergence
const easeOutBack = (x) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

// Quintic Ease-In-Out for cinematic camera flight
const easeInOutQuintic = (t) => {
  return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
};

const CIRCLE_TEX_RADIUS = 256;

export default function PixiSpatialCanvas({
  simDataRef,
  activeRay,
  warpTargetNodeId,
  onDragStart,
  onDragMove,
  onDragEnd,
  onNodeClick,
  onNodeDoubleClick,
  onNodeHover,
  activeFilePath,
  selectedNodeId,
  searchQuery,
  settings
}) {
  const containerRef = useRef(null);
  const appRef = useRef(null);
  const viewportRef = useRef(null);
  const cameraWarpRef = useRef(null);
  const [hoveredNode, setHoveredNode] = useState(null);
  const [contextEpoch, setContextEpoch] = useState(0);

  // Unified mutable state bridge (Zero React re-mount / ticker restarts on hover, slider, or drag)
  const stateRef = useRef({
    activeRay,
    warpTargetNodeId,
    onDragStart,
    onDragMove,
    onDragEnd,
    onNodeClick,
    onNodeDoubleClick,
    onNodeHover,
    activeFilePath,
    selectedNodeId,
    searchQuery,
    settings
  });

  useEffect(() => {
    stateRef.current = {
      activeRay,
      warpTargetNodeId,
      onDragStart,
      onDragMove,
      onDragEnd,
      onNodeClick,
      onNodeDoubleClick,
      onNodeHover,
      activeFilePath,
      selectedNodeId,
      searchQuery,
      settings
    };
  }, [
    activeRay,
    warpTargetNodeId,
    onDragStart,
    onDragMove,
    onDragEnd,
    onNodeClick,
    onNodeDoubleClick,
    onNodeHover,
    activeFilePath,
    selectedNodeId,
    searchQuery,
    settings
  ]);

  useEffect(() => {
    if (!containerRef.current || !simDataRef?.current) return;

    let isMounted = true;
    let viewport = null;
    const spriteMap = new Map();
    let cleanupCanvasListeners = null;

    const initPixi = async () => {
      const container = containerRef.current;
      if (!container) return;

      const initW = Math.max(1, Math.floor(container.clientWidth || window.innerWidth || 800));
      const initH = Math.max(1, Math.floor(container.clientHeight || window.innerHeight || 600));

      const initOptions = {
        width: initW,
        height: initH,
        backgroundColor: THEME.background,
        resolution: window.devicePixelRatio || 1,
        autoDensity: true,
        antialias: false
      };

      let app = new PIXI.Application();
      try {
        await app.init({ ...initOptions, preference: 'webgpu' });
      } catch {
        try {
          app.destroy(true, { children: true });
        } catch {}
        app = new PIXI.Application();
        await app.init({ ...initOptions, preference: 'webgl' });
      }

      if (!isMounted || !containerRef.current) {
        try {
          app.destroy(true, { children: true });
        } catch {}
        return;
      }

      // Clear any leftover canvas element inside container before appending
      while (containerRef.current.firstChild) {
        containerRef.current.removeChild(containerRef.current.firstChild);
      }

      app.canvas.style.display = 'block';
      app.canvas.style.touchAction = 'none';
      containerRef.current.appendChild(app.canvas);
      appRef.current = app;

      // Guard against Electron webview context loss leaving a permanent black screen
      const handleContextLost = (e) => {
        e.preventDefault();
      };
      const handleContextRestored = () => {
        setContextEpoch((prev) => prev + 1);
      };
      app.canvas.addEventListener('webglcontextlost', handleContextLost);
      app.canvas.addEventListener('webglcontextrestored', handleContextRestored);

      app.stage.eventMode = 'static';
      app.stage.hitArea = app.screen;

      const curW = Math.max(1, Math.floor(containerRef.current.clientWidth || initW));
      const curH = Math.max(1, Math.floor(containerRef.current.clientHeight || initH));
      if (curW !== initW || curH !== initH) {
        app.renderer.resize(curW, curH);
        app.stage.hitArea = app.screen;
      }

      // 1. INFINITE CAMERA VIEWPORT
      viewport = new Viewport({
        screenWidth: app.screen.width,
        screenHeight: app.screen.height,
        worldWidth: 300000,
        worldHeight: 300000,
        events: app.renderer.events
      });
      viewport.eventMode = 'static';
      viewportRef.current = viewport;

      let hoveredNodeIdInternal = null;

      const clearActiveHover = () => {
        if (hoveredNodeIdInternal) {
          hoveredNodeIdInternal = null;
          setHoveredNode(null);
          stateRef.current.onNodeHover?.(false, null);
        }
      };

      viewport.drag({ mouseButtons: 'left' }).pinch().wheel().decelerate();
      viewport.on('pointerdown', (e) => {
        if (e.button === 0 && e.target === viewport) {
          clearActiveHover();
          stateRef.current.onNodeClick?.(null);
        }
      });
      viewport.on('zoomed', clearActiveHover);
      viewport.on('wheel', clearActiveHover);
      viewport.on('pinch-start', clearActiveHover);
      viewport.on('drag-start', clearActiveHover);

      app.stage.on('pointermove', (e) => {
        if (e.target === app.stage || e.target === viewport) {
          clearActiveHover();
        }
      });

      const handleCanvasPointerLeave = () => {
        clearActiveHover();
      };
      app.canvas.addEventListener('pointerleave', handleCanvasPointerLeave);
      app.canvas.addEventListener('mouseleave', handleCanvasPointerLeave);

      cleanupCanvasListeners = () => {
        app.canvas?.removeEventListener('pointerleave', handleCanvasPointerLeave);
        app.canvas?.removeEventListener('mouseleave', handleCanvasPointerLeave);
        app.canvas?.removeEventListener('webglcontextlost', handleContextLost);
        app.canvas?.removeEventListener('webglcontextrestored', handleContextRestored);
      };

      viewport.moveCenter(0, 0);
      viewport.setZoom(0.45);
      viewport.update(0);
      app.stage.addChild(viewport);

      // 2. LAYER PIPELINE (Exact Depth Z-Ordering of Original IDE)
      const nebulaLayer = new PIXI.Graphics();
      const edgeLayer = new PIXI.Graphics();
      const bridgePhotonLayer = new PIXI.Graphics();
      const overlayLayer = new PIXI.Graphics();
      const nodeLayer = new PIXI.Container();
      const labelLayer = new PIXI.Container();

      const blurFilter = new PIXI.BlurFilter();
      blurFilter.blur = THEME.nebula.blurRadius;
      nebulaLayer.filters = [blurFilter];

      viewport.addChild(nebulaLayer);
      viewport.addChild(edgeLayer);
      viewport.addChild(bridgePhotonLayer);
      viewport.addChild(overlayLayer);
      viewport.addChild(nodeLayer);
      viewport.addChild(labelLayer);

      // High-resolution circle texture (radius 256)
      const circleGfx = new PIXI.Graphics().circle(0, 0, CIRCLE_TEX_RADIUS).fill(0xffffff);
      const circleTexture = app.renderer.generateTexture(circleGfx);

      let globalDraggingNodeId = null;
      let dragOriginScreen = { x: 0, y: 0 };
      let lastWarpProcessedId = null;

      // Exact Hierarchical Topology Cache
      let hierarchyCache = {
        signature: '',
        parentMap: new Map(),
        nodeMetaMap: new Map(),
        topDownOrder: [],
        bottomUpOrder: [],
        primaryRootId: null
      };

      const rebuildHierarchyTopology = (nodes, edges) => {
        const nodeById = new Map();
        nodes.forEach(n => nodeById.set(n.id, n));

        const parentMap = new Map();

        // 1. Direct hierarchy edges from AST/Filesystem graph
        edges.forEach(e => {
          if (e.type !== 'hierarchy') return;
          const srcId = typeof e.source === 'object' ? e.source.id : e.source;
          const tgtId = typeof e.target === 'object' ? e.target.id : e.target;
          if (srcId && tgtId && srcId !== tgtId && nodeById.has(srcId) && nodeById.has(tgtId)) {
            parentMap.set(tgtId, srcId);
          }
        });

        // 2. Fallback path-based parent resolution
        nodes.forEach(n => {
          if (parentMap.has(n.id)) return;
          const nType = n.data?.nodeType || n.nodeType;

          if (nType === 'function') {
            const fileCandidate = n.data?.filePath ? `file::${n.data.filePath}` : null;
            if (fileCandidate && nodeById.has(fileCandidate) && fileCandidate !== n.id) {
              parentMap.set(n.id, fileCandidate);
            }
          } else if (nType === 'folder') {
            const rawFolder = n.id.startsWith('folder::') ? n.id.slice(8) : n.id;
            const cleanFolder = rawFolder.replace(/\\/g, '/');
            let slashIdx = cleanFolder.lastIndexOf('/');
            while (slashIdx > 0) {
              const sub = cleanFolder.substring(0, slashIdx);
              const parentFolderCandidate = nodeById.has(sub) ? sub : `folder::${sub}`;
              if (nodeById.has(parentFolderCandidate) && parentFolderCandidate !== n.id) {
                parentMap.set(n.id, parentFolderCandidate);
                break;
              }
              slashIdx = cleanFolder.lastIndexOf('/', slashIdx - 1);
            }
          }
        });

        // 3. Identify top-level roots and select primary workspace hub
        const childCountMap = new Map();
        parentMap.forEach((pId) => {
          childCountMap.set(pId, (childCountMap.get(pId) || 0) + 1);
        });

        const topFolders = nodes.filter(n => (n.data?.nodeType || n.nodeType) === 'folder' && !parentMap.has(n.id));
        let primaryRootId = null;

        if (topFolders.length > 0) {
          topFolders.sort((a, b) => (childCountMap.get(b.id) || 0) - (childCountMap.get(a.id) || 0));
          primaryRootId = topFolders[0].id;
        } else {
          const topFiles = nodes.filter(n => (n.data?.nodeType || n.nodeType) === 'file' && !parentMap.has(n.id));
          if (topFiles.length > 0) {
            topFiles.sort((a, b) => (childCountMap.get(b.id) || 0) - (childCountMap.get(a.id) || 0));
            primaryRootId = topFiles[0].id;
          } else if (nodes.length > 0) {
            primaryRootId = nodes[0].id;
          }
        }

        // 4. Compute natural folder depths
        const folderDepthMap = new Map();
        let maxFolderDepth = 1;

        nodes.forEach(n => {
          if ((n.data?.nodeType || n.nodeType) !== 'folder') return;
          let d = 0;
          let curr = n.id;
          const seen = new Set([curr]);
          while (parentMap.has(curr)) {
            const next = parentMap.get(curr);
            if (seen.has(next)) {
              parentMap.delete(curr);
              break;
            }
            seen.add(next);
            d++;
            curr = next;
          }
          folderDepthMap.set(n.id, d);
          if (d > maxFolderDepth) maxFolderDepth = d;
        });

        // 5. Connect root-level files and secondary folders to primaryRootId for macro coalescence
        const rootLevelFileSet = new Set();
        if (primaryRootId) {
          nodes.forEach(n => {
            if (n.id === primaryRootId || parentMap.has(n.id)) return;
            const nType = n.data?.nodeType || n.nodeType;
            if (nType === 'file') {
              parentMap.set(n.id, primaryRootId);
              rootLevelFileSet.add(n.id);
            } else {
              parentMap.set(n.id, primaryRootId);
            }
          });
        }

        // 6. Build cycle-free children adjacency and top-down / bottom-up topological ordering
        const childrenListMap = new Map();
        parentMap.forEach((pId, cId) => {
          if (!childrenListMap.has(pId)) childrenListMap.set(pId, []);
          childrenListMap.get(pId).push(cId);
        });

        const topDownOrder = [];
        const visited = new Set();
        const queue = [];

        if (primaryRootId && nodeById.has(primaryRootId)) {
          queue.push(primaryRootId);
          visited.add(primaryRootId);
        }
        nodes.forEach(n => {
          if (!parentMap.has(n.id) && !visited.has(n.id)) {
            queue.push(n.id);
            visited.add(n.id);
          }
        });

        let qIdx = 0;
        while (qIdx < queue.length) {
          const currId = queue[qIdx++];
          topDownOrder.push(currId);
          const kids = childrenListMap.get(currId) || [];
          for (let i = 0; i < kids.length; i++) {
            const kId = kids[i];
            if (!visited.has(kId)) {
              visited.add(kId);
              queue.push(kId);
            }
          }
        }

        nodes.forEach(n => {
          if (!visited.has(n.id)) {
            visited.add(n.id);
            topDownOrder.push(n.id);
          }
        });

        const bottomUpOrder = [...topDownOrder].reverse();

        // 7. Store per-node structural metadata
        const nodeMetaMap = new Map();
        nodes.forEach(n => {
          if (n.id === primaryRootId || !parentMap.has(n.id)) {
            nodeMetaMap.set(n.id, { role: 'primaryRoot', stagger: 0, depthOffset: 0 });
            return;
          }

          const nType = n.data?.nodeType || n.nodeType;
          const h = hashString01(n.id);
          const stagger = (h - 0.5) * 0.035;

          if (nType === 'function') {
            nodeMetaMap.set(n.id, { role: 'function', stagger, depthOffset: 0 });
          } else if (nType === 'file') {
            if (rootLevelFileSet.has(n.id) && topFolders.length > 0) {
              nodeMetaMap.set(n.id, { role: 'rootFile', stagger, depthOffset: 0 });
            } else {
              nodeMetaMap.set(n.id, { role: 'file', stagger, depthOffset: 0 });
            }
          } else if (nType === 'folder') {
            const d = folderDepthMap.get(n.id) ?? 0;
            if (d >= 1) {
              const depthOffset = maxFolderDepth > 1 ? ((d - 1) / (maxFolderDepth - 1)) * 0.22 : 0;
              nodeMetaMap.set(n.id, { role: 'subfolder', stagger, depthOffset });
            } else {
              nodeMetaMap.set(n.id, { role: 'topFolder', stagger, depthOffset: 0 });
            }
          }
        });

        hierarchyCache = {
          signature: `${nodes.length}:${edges.length}:${primaryRootId || ''}`,
          parentMap,
          nodeMetaMap,
          topDownOrder,
          bottomUpOrder,
          primaryRootId
        };
      };

      const createNodeSprite = (node) => {
        const nType = node.data?.nodeType || node.nodeType || 'function';
        const isFolder = nType === 'folder';
        const isFile = nType === 'file';

        const baseSize = isFolder
          ? THEME.sizes.folder
          : isFile
            ? THEME.sizes.file
            : THEME.sizes.function;

        const targetScale = baseSize / CIRCLE_TEX_RADIUS;

        let color = hexToNumber(THEME.nodes.function);
        if (isFolder) color = hexToNumber(THEME.nodes.folder);
        if (isFile) color = hexToNumber(THEME.nodes.file);

        if (node.data?.risk === 'high') color = hexToNumber(THEME.nodes.highRisk);
        else if (node.data?.risk === 'medium') color = hexToNumber(THEME.nodes.mediumRisk);

        const sprite = new PIXI.Sprite(circleTexture);
        sprite.anchor.set(0.5);
        sprite.scale.set(node.spawnProgress > 0 ? targetScale : 0);
        sprite.tint = color;
        sprite.visible = false;
        sprite.eventMode = 'static';
        sprite.cursor = 'pointer';

        let lastClickTime = 0;

        sprite.on('pointerdown', (e) => {
          if (e.button !== 0) return;
          e.stopPropagation();

          const now = Date.now();
          if (now - lastClickTime < 450 && !isFolder) {
            stateRef.current.onNodeDoubleClick?.(node);
            lastClickTime = 0;
          } else {
            lastClickTime = now;
          }

          globalDraggingNodeId = node.id;
          dragOriginScreen = { x: e.global.x, y: e.global.y };
          if (viewport.plugins) {
            viewport.plugins.pause('drag');
          }
          viewport.pause = true;

          const pos = viewport.toWorld(e.global);
          stateRef.current.onDragStart?.(node.id, pos.x, pos.y);
          hoveredNodeIdInternal = node.id;
          stateRef.current.onNodeHover?.(true, node.id);
        });

        sprite.on('globalpointermove', (e) => {
          if (globalDraggingNodeId === node.id) {
            const pos = viewport.toWorld(e.global);
            stateRef.current.onDragMove?.(node.id, pos.x, pos.y);
          }
        });

        const stopDrag = (e) => {
          if (globalDraggingNodeId === node.id) {
            const draggedId = node.id;
            globalDraggingNodeId = null;
            if (viewport.plugins) {
              viewport.plugins.resume('drag');
            }
            viewport.pause = false;

            stateRef.current.onDragEnd?.(draggedId);

            const curX = e?.global ? e.global.x : dragOriginScreen.x;
            const curY = e?.global ? e.global.y : dragOriginScreen.y;
            const dx = curX - dragOriginScreen.x;
            const dy = curY - dragOriginScreen.y;
            const distMoved = Math.sqrt(dx * dx + dy * dy);
            if (distMoved < 8) {
              stateRef.current.onNodeClick?.(node);
            }
          }
        };

        sprite.on('pointerup', stopDrag);
        sprite.on('pointerupoutside', stopDrag);

        sprite.on('pointerover', () => {
          if (!globalDraggingNodeId) {
            hoveredNodeIdInternal = node.id;
            setHoveredNode(node);
            stateRef.current.onNodeHover?.(true, node.id);
          }
        });

        sprite.on('pointerout', () => {
          if (globalDraggingNodeId !== node.id) {
            if (hoveredNodeIdInternal === node.id) {
              hoveredNodeIdInternal = null;
              setHoveredNode(null);
            }
            stateRef.current.onNodeHover?.(false, null);
          }
        });

        const label = new PIXI.Text({
          text: node.data?.label || node.name || node.id.split('::').slice(-2).join(' · ') || 'unnamed',
          resolution: Math.max(2, Math.min(4, (window.devicePixelRatio || 1) * 2.5)),
          style: {
            fontFamily: 'monospace',
            fontSize: isFolder ? 16 : isFile ? 12.5 : 11,
            fill: isFolder ? 0xe2e8f0 : isFile ? 0xcbd5e1 : 0x94a3b8,
            fontWeight: isFolder ? 'bold' : isFile ? '600' : 'normal'
          }
        });
        label.anchor.set(0.5, 0);
        label.alpha = 0;
        label.visible = false;
        label.eventMode = 'none';

        nodeLayer.addChild(sprite);
        labelLayer.addChild(label);

        const hVal = hashString01(node.id);
        const swirlFactor = (hVal >= 0.5 ? 1 : -1) * (0.08 + (hVal % 0.06));
        const intrinsicMass = isFolder ? 3.2 : isFile ? 2.0 : 1.0;
        const initX = typeof node.x === 'number' && !isNaN(node.x) ? node.x : 0;
        const initY = typeof node.y === 'number' && !isNaN(node.y) ? node.y : 0;

        spriteMap.set(node.id, {
          node,
          sprite,
          label,
          baseSize,
          targetScale,
          color,
          mergeProgress: 0,
          absorbedMass: 0,
          massSwell: 1,
          activityPulse: 0,
          currentScale: targetScale,
          worldRadius: baseSize,
          childMergeAlpha: 1,
          spawnP: node.spawnProgress || 0,
          isSpawned: !!node.isSpawned,
          rx: initX,
          ry: initY,
          swirlFactor,
          hVal,
          intrinsicMass
        });
      };

      // Initial population
      const initialNodes = simDataRef.current.nodes || [];
      const initialEdges = simDataRef.current.edges || [];
      initialNodes.forEach(createNodeSprite);
      rebuildHierarchyTopology(initialNodes, initialEdges);

      let frameCount = 0;
      const frameMassAccum = new Map();
      const framePulseAccum = new Map();
      const drawnConduits = new Set();
      let cachedNebulaHulls = [];

      // Safety global pointerup release if pointer is released outside webview iframe
      const handleGlobalPointerUp = () => {
        if (globalDraggingNodeId) {
          const prevId = globalDraggingNodeId;
          globalDraggingNodeId = null;
          if (viewport?.plugins) {
            viewport.plugins.resume('drag');
          }
          if (viewport) viewport.pause = false;
          stateRef.current.onDragEnd?.(prevId);
        }
      };
      window.addEventListener('pointerup', handleGlobalPointerUp);

      // 3. THE 60+ FPS HARDWARE TICK LOOP
      app.ticker.add(() => {
        try {
          frameCount++;

          // Self-healing resize guard in case VS Code pane changed dimensions while hidden
          if (containerRef.current) {
            const cw = Math.floor(containerRef.current.clientWidth || 0);
            const ch = Math.floor(containerRef.current.clientHeight || 0);
            if (cw > 1 && ch > 1 && (app.screen.width !== cw || app.screen.height !== ch)) {
              const prevC = viewport.center;
              app.renderer.resize(cw, ch);
              app.stage.hitArea = app.screen;
              viewport.resize(cw, ch, 300000, 300000);
              if (prevC && !isNaN(prevC.x) && !isNaN(prevC.y)) {
                viewport.moveCenter(prevC.x, prevC.y);
              }
              viewport.update(0);
            }
          }

          if (viewport.screenWidth !== app.screen.width || viewport.screenHeight !== app.screen.height) {
            const prevC = viewport.center;
            viewport.resize(app.screen.width, app.screen.height, 300000, 300000);
            if (prevC && !isNaN(prevC.x) && !isNaN(prevC.y)) {
              viewport.moveCenter(prevC.x, prevC.y);
            }
            viewport.update(0);
          }

          const zoom = viewport.scale.x;
          const curSettings = stateRef.current.settings || {};
          const currentActiveRay = stateRef.current.activeRay;
          const targetWarpId = stateRef.current.warpTargetNodeId;
          const currentSelectedId = stateRef.current.selectedNodeId;
          const currentActiveFilePath = stateRef.current.activeFilePath;
          const query = (stateRef.current.searchQuery || '').trim().toLowerCase();
          const visibleBounds = viewport.getVisibleBounds();
          const allowLabels = curSettings.showNodeLabels ?? true;

          // Live Configurable Parameters from Settings
          const animSpeed = Math.max(0.05, Math.min(10.0, Number(curSettings.spatialAnimationSpeed ?? 1.0)));
          const globalNodeScale = Math.max(0.05, Number(curSettings.spatialNodeScale ?? 1.0));
          const globalLineScale = Math.max(0.05, Number(curSettings.spatialLineScale ?? 2.5));
          const globalTextScale = Math.max(0.05, Number(curSettings.spatialTextScale ?? 1.0));
          const selectedLineWidth = Math.max(0.1, Number(curSettings.spatialSelectedLineWidth ?? 1.0));
          const bridgeLineWidth = Math.max(0.1, Number(curSettings.spatialBridgeLineWidth ?? 1.0));
          const purpleLineWidth = Math.max(0.1, Number(curSettings.spatialPurpleLineWidth ?? 1.0));
          const folderLabelZoom = Math.max(0.005, Number(curSettings.spatialFolderLabelZoom ?? 0.05));
          const fileLabelZoom = Math.max(0.01, Number(curSettings.spatialFileLabelZoom ?? 0.25));
          const funcLabelZoom = Math.max(0.01, Number(curSettings.spatialFuncLabelZoom ?? 1.2));
          const repulseStrength = Math.max(0.05, Number(curSettings.spatialMergeRepulsion ?? 1.5));
          const transitionSpeed = Math.max(0.01, Math.min(2.0, Number(curSettings.spatialTransitionSpeed ?? 0.28)));
          const lod1Zoom = Math.max(0.01, Number(curSettings.spatialLod1Zoom ?? 0.35));
          const lod2Zoom = Math.max(0.005, Number(curSettings.spatialLod2Zoom ?? 0.07));
          const lod3Zoom = Math.max(0.001, Number(curSettings.spatialLod3Zoom ?? 0.03));
          const lod4Zoom = Math.max(0.0005, Number(curSettings.spatialLod4Zoom ?? 0.001));

          const currentGraphNodes = simDataRef.current.nodes || [];
          const currentGraphEdges = simDataRef.current.edges || [];

          // A. 3D CAMERA WARP FLIGHT (Search Warp)
          if (targetWarpId && targetWarpId !== lastWarpProcessedId) {
            lastWarpProcessedId = targetWarpId;
            const targetNode = currentGraphNodes.find(n => n.id === targetWarpId);
            if (targetNode && typeof targetNode.x === 'number' && !isNaN(targetNode.x)) {
              const currentCenter = viewport.center;
              cameraWarpRef.current = {
                nodeId: targetWarpId,
                startX: currentCenter.x,
                startY: currentCenter.y,
                startZoom: viewport.scale.x,
                targetX: targetNode.x,
                targetY: targetNode.y,
                targetZoom: 1.55,
                progress: 0
              };
            }
          }

          if (cameraWarpRef.current) {
            const warp = cameraWarpRef.current;
            warp.progress += 0.028 * animSpeed;
            const t = Math.min(1, warp.progress);
            const ease = easeInOutQuintic(t);

            const curX = warp.startX + (warp.targetX - warp.startX) * ease;
            const curY = warp.startY + (warp.targetY - warp.startY) * ease;
            const curZoom = warp.startZoom + (warp.targetZoom - warp.startZoom) * ease;

            viewport.moveCenter(curX, curY);
            viewport.setZoom(curZoom);

            if (t >= 1) {
              const finalTargetId = warp.nodeId;
              cameraWarpRef.current = null;
              stateRef.current.onNodeHover?.(true, finalTargetId);
            }
          }

          // B. SPRITE ENTITY & HIERARCHY TOPOLOGY RECONCILIATION
          if (frameCount === 1 || frameCount % 4 === 0 || spriteMap.size !== currentGraphNodes.length) {
            const currentIdSet = new Set(currentGraphNodes.map(n => n.id));
            let topologyDirty = false;

            spriteMap.forEach((obj, id) => {
              if (!currentIdSet.has(id)) {
                nodeLayer.removeChild(obj.sprite);
                labelLayer.removeChild(obj.label);
                obj.sprite.destroy();
                obj.label.destroy();
                spriteMap.delete(id);
                topologyDirty = true;
              }
            });

            currentGraphNodes.forEach(n => {
              const existing = spriteMap.get(n.id);
              if (!existing) {
                createNodeSprite(n);
                topologyDirty = true;
              } else {
                existing.node = n;
              }
            });

            const expectedSig = `${currentGraphNodes.length}:${currentGraphEdges.length}:${hierarchyCache.primaryRootId || ''}`;
            if (topologyDirty || hierarchyCache.signature !== expectedSig) {
              rebuildHierarchyTopology(currentGraphNodes, currentGraphEdges);
            }
          }

          // C. PROCEDURAL HIERARCHICAL MERGING & DIVISION ENGINE
          const { parentMap, nodeMetaMap, topDownOrder, bottomUpOrder } = hierarchyCache;

          // Pass 1: Top-down LOD threshold & merge interpolation
          frameMassAccum.clear();
          framePulseAccum.clear();

          for (let i = 0; i < topDownOrder.length; i++) {
            const id = topDownOrder[i];
            const obj = spriteMap.get(id);
            if (!obj) continue;

            let targetMerge = 0;
            const meta = nodeMetaMap.get(id);
            if (meta && meta.role !== 'primaryRoot' && globalDraggingNodeId !== id) {
              let threshold = 0;
              if (meta.role === 'function') {
                threshold = lod1Zoom * (1 + meta.stagger);
              } else if (meta.role === 'file') {
                threshold = lod2Zoom * (1 + meta.stagger);
              } else if (meta.role === 'subfolder' || meta.role === 'rootFile') {
                threshold = lod3Zoom * (1 + meta.depthOffset + meta.stagger);
              } else if (meta.role === 'topFolder') {
                threshold = lod4Zoom * (1 + meta.stagger * 0.5);
              }

              if (threshold > 0) {
                const hyst = Math.max(0.002, threshold * 0.035);
                if (obj.isMerged === undefined) {
                  obj.isMerged = zoom < threshold;
                  obj.mergeProgress = obj.isMerged ? 1.0 : 0.0;
                } else if (!obj.isMerged && zoom < threshold - hyst) {
                  obj.isMerged = true;
                } else if (obj.isMerged && zoom > threshold + hyst) {
                  obj.isMerged = false;
                }
                targetMerge = obj.isMerged ? 1.0 : 0.0;
              }
            }

            const prevM = obj.mergeProgress ?? 0;
            const diff = targetMerge - prevM;
            if (Math.abs(diff) > 0.0005) {
              const animRate = Math.max(0.02, Math.min(0.25, transitionSpeed * animSpeed * 0.16));
              const ease = Math.sin(prevM * Math.PI) * 0.8 + 0.2;
              const step = Math.sign(diff) * Math.max(0.018 * animSpeed, animRate * ease);
              obj.mergeProgress = Math.abs(step) >= Math.abs(diff) ? targetMerge : prevM + step;
            } else {
              obj.mergeProgress = targetMerge;
            }

            frameMassAccum.set(id, 0);
            framePulseAccum.set(id, 0);
          }

          // Pass 2: Bottom-up absorbed mass, squeeze scale & celestial bounce pop
          for (let i = 0; i < bottomUpOrder.length; i++) {
            const id = bottomUpOrder[i];
            const obj = spriteMap.get(id);
            if (!obj) continue;

            const node = obj.node;
            if (node.isSpawned && (node.spawnProgress || 0) < 1) {
              node.spawnProgress = Math.min(1, (node.spawnProgress || 0) + 0.038 * animSpeed);
            }

            const p = node.isSpawned ? Math.max(0, Math.min(1, node.spawnProgress || 0)) : 0;
            const isSpawned = !!node.isSpawned && p > 0.01;
            const bounceMultiplier = isSpawned ? easeOutBack(p) : 0;

            const targetMass = frameMassAccum.get(id) || 0;
            const massDiff = targetMass - obj.absorbedMass;
            if (Math.abs(massDiff) > 0.005) {
              obj.absorbedMass += massDiff * Math.min(0.45, transitionSpeed * 1.15 * animSpeed);
            } else {
              obj.absorbedMass = targetMass;
            }

            const targetPulse = framePulseAccum.get(id) || 0;
            obj.activityPulse += (targetPulse - obj.activityPulse) * 0.26;

            const m = obj.mergeProgress;
            const pId = parentMap.get(id);
            if (pId && frameMassAccum.has(pId)) {
              if (m > 0.001) {
                const transferWeight = m * m;
                const contributedMass = transferWeight * (obj.intrinsicMass + targetMass);
                frameMassAccum.set(pId, (frameMassAccum.get(pId) || 0) + contributedMass);

                const boundaryActivity = Math.sin(Math.max(0, Math.min(1, (m - 0.25) / 0.70)) * Math.PI);
                if (boundaryActivity > 0.05) {
                  framePulseAccum.set(pId, Math.max(framePulseAccum.get(pId) || 0, boundaryActivity));
                }
              } else if (targetMass > 0.01) {
                frameMassAccum.set(pId, (frameMassAccum.get(pId) || 0) + targetMass * 0.35);
              }
            }

            const massSwell = 1.0 + Math.min(3.6, Math.pow(Math.max(0, obj.absorbedMass), 0.52) * 0.42);
            const pulseSwell = 1.0 + (obj.activityPulse * 0.12);

            let childMergeScale = 1.0;
            let childMergeAlpha = 1.0;
            if (m > 0.40) {
              const coreT = Math.min(1, (m - 0.40) / 0.60);
              const smoothCore = coreT * coreT * (3 - 2 * coreT);
              childMergeScale = 1.0 - smoothCore * 0.88;
            }
            if (m > 0.52) {
              const alphaT = Math.min(1, (m - 0.52) / 0.45);
              childMergeAlpha = 1.0 - alphaT * alphaT;
            }

            const currentScale = obj.targetScale * Math.max(0, bounceMultiplier) * globalNodeScale * massSwell * pulseSwell * childMergeScale;
            obj.massSwell = massSwell;
            obj.currentScale = currentScale;
            obj.worldRadius = CIRCLE_TEX_RADIUS * currentScale;
            obj.childMergeAlpha = childMergeAlpha;
            obj.spawnP = p;
            obj.isSpawned = isSpawned;

            node.worldRadius = obj.worldRadius;
            node.repulseStrength = repulseStrength;
          }

          // Pass 3: Top-down rendered position interpolation into parent (with organic swirl)
          for (let i = 0; i < topDownOrder.length; i++) {
            const id = topDownOrder[i];
            const obj = spriteMap.get(id);
            if (!obj) continue;

            const node = obj.node;
            const homeX = typeof node.x === 'number' && !isNaN(node.x) ? node.x : 0;
            const homeY = typeof node.y === 'number' && !isNaN(node.y) ? node.y : 0;

            const pId = parentMap.get(id);
            const parentObj = pId ? spriteMap.get(pId) : null;
            const m = obj.mergeProgress;

            if (!obj.isSpawned && parentObj) {
              obj.rx = parentObj.rx;
              obj.ry = parentObj.ry;
            } else if (parentObj && m > 0.0005 && globalDraggingNodeId !== id) {
              const px = parentObj.rx;
              const py = parentObj.ry;
              const dx = homeX - px;
              const dy = homeY - py;

              const pullEase = m * m * (3 - 2 * m);
              const swirl = m * (1 - m) * obj.swirlFactor;

              obj.rx = px + dx * (1 - pullEase) - dy * swirl;
              obj.ry = py + dy * (1 - pullEase) + dx * swirl;
            } else {
              obj.rx = homeX;
              obj.ry = homeY;
            }

            node.rx = obj.rx;
            node.ry = obj.ry;
            node.mergeProgress = m;
            node.absorbedMass = obj.absorbedMass;
          }

          // Dynamic zoom scaling factors
          const zoomLineRatio = 0.45 / Math.max(0.015, zoom);
          const dynamicZoomLineScale = zoom < 0.45
            ? Math.pow(zoomLineRatio, 0.68)
            : Math.pow(zoomLineRatio, 0.42);
          const edgeZoomBoost = globalLineScale * dynamicZoomLineScale;
          const zoomAlphaBoost = zoom < 0.45 ? Math.min(1.45, Math.pow(zoomLineRatio, 0.22)) : 1.0;

          const zoomTextRatio = 0.70 / Math.max(0.02, zoom);
          const baseTextZoomScale = (zoom < 0.70
            ? Math.pow(zoomTextRatio, 0.66)
            : Math.pow(zoomTextRatio, 0.48)) * globalTextScale;

          // D. OVERLAY RINGS (Selected CAD Reticle, Active VS Code File & Hover Glow)
          overlayLayer.clear();
          const pulse = (Math.sin(frameCount * 0.14 * animSpeed) + 1) * 0.5;

          currentGraphNodes.forEach(node => {
            const obj = spriteMap.get(node.id);
            if (!obj || !obj.isSpawned) return;

            const isSelected = currentSelectedId === node.id;
            const normNodeFile = (node.data?.filePath || '').replace(/\\/g, '/');
            const normActiveFile = (currentActiveFilePath || '').replace(/\\/g, '/');
            const isActive = !!(
              normActiveFile &&
              normNodeFile &&
              (node.data?.nodeType === 'file' || node.nodeType === 'file') &&
              (normActiveFile === normNodeFile || normActiveFile.endsWith('/' + normNodeFile) || normNodeFile.endsWith('/' + normActiveFile))
            );
            const isSearchMatch = query.length > 0 && (node.name || '').toLowerCase().includes(query);

            if ((isSelected || isActive || isSearchMatch) && obj.childMergeAlpha > 0.05) {
              const ox = Math.round(obj.rx);
              const oy = Math.round(obj.ry);
              const baseR = obj.worldRadius || 18;
              const innerR = baseR + 3.5 * edgeZoomBoost;

              overlayLayer.circle(ox, oy, innerR);
              overlayLayer.stroke({
                width: (isSelected ? 1.8 : 1.5) * edgeZoomBoost,
                color: isSelected ? 0x38bdf8 : isSearchMatch ? 0xfacc15 : 0x38bdf8,
                alpha: (isSelected ? 0.95 : 0.78) * obj.childMergeAlpha
              });

              if (isSelected) {
                const auraR = innerR + 4.5 + (pulse * 2.5);
                overlayLayer.circle(ox, oy, auraR);
                overlayLayer.stroke({ width: 1.0 * edgeZoomBoost, color: 0x0284c7, alpha: (0.35 + pulse * 0.15) * obj.childMergeAlpha });
                overlayLayer.fill({ color: 0x0284c7, alpha: (0.08 + pulse * 0.04) * obj.childMergeAlpha });

                // Precision CAD Reticle (4 Cardinal Marks)
                const tickGap = 2.0 * edgeZoomBoost;
                const tickLen = 4.0 * edgeZoomBoost;
                const tickR = auraR + tickGap;
                overlayLayer.moveTo(ox, oy - tickR);
                overlayLayer.lineTo(ox, oy - tickR - tickLen);
                overlayLayer.moveTo(ox, oy + tickR);
                overlayLayer.lineTo(ox, oy + tickR + tickLen);
                overlayLayer.moveTo(ox - tickR, oy);
                overlayLayer.lineTo(ox - tickR - tickLen, oy);
                overlayLayer.moveTo(ox + tickR, oy);
                overlayLayer.lineTo(ox + tickR + tickLen, oy);
                overlayLayer.stroke({ width: 1.2 * edgeZoomBoost, color: 0x38bdf8, alpha: 0.85 * obj.childMergeAlpha });
              }
            }
          });

          // E. DYNAMIC ML NEBULA CONVEX HULLS (Synchronized With Procedural Merging)
          nebulaLayer.clear();
          let drewAnyNebula = false;

          if (zoom <= 1.65) {
            const closeUpFade = zoom > 1.15 ? Math.max(0, 1 - (zoom - 1.15) / 0.50) : 1.0;
            const nebulaZoomScale = Math.pow(0.45 / Math.max(0.02, zoom), 0.25) * globalNodeScale;
            const nebulaColors = THEME.nebula.colors || [];

            if (frameCount % 3 === 0 || cachedNebulaHulls.length === 0) {
              cachedNebulaHulls = [];
              const groups = {};
              const groupWeights = {};

              currentGraphNodes.forEach(n => {
                const comm = n.data?.community;
                const obj = spriteMap.get(n.id);
                if (comm === undefined || comm === null || !obj || !obj.isSpawned || obj.spawnP <= 0.3) return;

                const m = obj.mergeProgress;
                const pId = parentMap.get(n.id);
                const pObj = pId ? spriteMap.get(pId) : null;
                const sameCommParent = pObj && pObj.node?.data?.community === comm;

                if (sameCommParent && m > 0.94) return;

                const memberWeight = (!sameCommParent && pObj) ? Math.max(0, 1 - m * 1.15) : (1 - m * 0.4);
                if (memberWeight <= 0.04) return;

                if (!groups[comm]) {
                  groups[comm] = [];
                  groupWeights[comm] = 0;
                }
                groups[comm].push({ obj, m, memberWeight });
                if (memberWeight > groupWeights[comm]) {
                  groupWeights[comm] = memberWeight;
                }
              });

              const baseNebulaPad = THEME.nebula.padding * 0.55 * nebulaZoomScale;
              const NEBULA_ANGLES = 12;

              Object.entries(groups).forEach(([commId, entries]) => {
                if (entries.length === 0 || nebulaColors.length === 0) return;
                const commAlphaWeight = Math.min(1, groupWeights[commId] || 0) * closeUpFade;
                if (commAlphaWeight <= 0.02) return;

                const pts = [];
                for (let i = 0; i < entries.length; i++) {
                  const { obj: o, m, memberWeight } = entries[i];
                  const padRadius = (o.worldRadius * 1.35 + baseNebulaPad * (1 - m * 0.70)) * Math.max(0.25, memberWeight);
                  for (let a = 0; a < NEBULA_ANGLES; a++) {
                    const theta = (a * Math.PI * 2) / NEBULA_ANGLES;
                    pts.push([
                      o.rx + Math.cos(theta) * padRadius,
                      o.ry + Math.sin(theta) * padRadius
                    ]);
                  }
                }

                const hull = pts.length >= 3 ? polygonHull(pts) : null;
                if (hull && hull.length >= 3) {
                  const colorObj = nebulaColors[parseInt(commId, 10) % nebulaColors.length];
                  const fillAlpha = THEME.nebula.fillOpacity * commAlphaWeight;
                  const strokeAlpha = THEME.nebula.strokeOpacity * commAlphaWeight;
                  const strokeWidth = Math.max(12, 34 * nebulaZoomScale);
                  cachedNebulaHulls.push({
                    hull,
                    colorObj,
                    fillAlpha,
                    strokeAlpha,
                    strokeWidth
                  });
                }
              });
            }

            for (let k = 0; k < cachedNebulaHulls.length; k++) {
              const item = cachedNebulaHulls[k];
              const hull = item.hull;
              const hLen = hull.length;
              drewAnyNebula = true;

              const startMidX = (hull[hLen - 1][0] + hull[0][0]) * 0.5;
              const startMidY = (hull[hLen - 1][1] + hull[0][1]) * 0.5;
              nebulaLayer.moveTo(startMidX, startMidY);

              for (let idx = 0; idx < hLen; idx++) {
                const curr = hull[idx];
                const next = hull[(idx + 1) % hLen];
                const midX = (curr[0] + next[0]) * 0.5;
                const midY = (curr[1] + next[1]) * 0.5;
                nebulaLayer.quadraticCurveTo(curr[0], curr[1], midX, midY);
              }
              nebulaLayer.closePath();

              nebulaLayer.fill({ color: hexToNumber(item.colorObj.fill), alpha: item.fillAlpha });
              nebulaLayer.stroke({
                color: hexToNumber(item.colorObj.stroke),
                alpha: item.strokeAlpha,
                width: item.strokeWidth,
                join: 'round',
                cap: 'round'
              });
            }
          } else {
            cachedNebulaHulls = [];
          }
          nebulaLayer.visible = drewAnyNebula;

          // F. EDGE & CROSS-STACK LASER BRIDGE PIPELINE
          edgeLayer.clear();
          bridgePhotonLayer.clear();
          drawnConduits.clear();

          const getEffectiveMass = (obj) => {
            if (!obj) return 0;
            let mass = obj.absorbedMass || 0;
            let currId = obj.node?.id;
            let guard = 0;
            while (currId && parentMap.has(currId) && guard < 32) {
              guard++;
              const pId = parentMap.get(currId);
              const pObj = spriteMap.get(pId);
              if (pObj && (pObj.absorbedMass || 0) > mass) {
                mass = pObj.absorbedMass || 0;
              }
              currId = pId;
            }
            return mass;
          };

          const conduitBundleCounts = new Map();
          for (let i = 0; i < currentGraphEdges.length; i++) {
            const e = currentGraphEdges[i];
            const sId = typeof e.source === 'object' ? e.source.id : e.source;
            const tId = typeof e.target === 'object' ? e.target.id : e.target;
            const s = spriteMap.get(sId);
            const t = spriteMap.get(tId);
            if (!s || !t) continue;
            const qx1 = Math.round(s.rx * 0.25);
            const qy1 = Math.round(s.ry * 0.25);
            const qx2 = Math.round(t.rx * 0.25);
            const qy2 = Math.round(t.ry * 0.25);
            const pairKey = (qx1 < qx2 || (qx1 === qx2 && qy1 <= qy2))
              ? `${e.type || 'hierarchy'}:${qx1},${qy1}-${qx2},${qy2}`
              : `${e.type || 'hierarchy'}:${qx2},${qy2}-${qx1},${qy1}`;
            conduitBundleCounts.set(pairKey, (conduitBundleCounts.get(pairKey) || 0) + 1);
          }

          const allowPhotons = curSettings.spatialParticles ?? true;

          currentGraphEdges.forEach(edge => {
            const srcId = typeof edge.source === 'object' ? edge.source.id : edge.source;
            const tgtId = typeof edge.target === 'object' ? edge.target.id : edge.target;
            const srcObj = spriteMap.get(srcId);
            const tgtObj = spriteMap.get(tgtId);

            if (!srcObj || !tgtObj || !srcObj.isSpawned || !tgtObj.isSpawned) return;

            const sx = srcObj.rx;
            const sy = srcObj.ry;
            const tx = tgtObj.rx;
            const ty = tgtObj.ry;
            if (isNaN(sx) || isNaN(sy) || isNaN(tx) || isNaN(ty)) return;

            const dx = tx - sx;
            const dy = ty - sy;
            const edgeLen = Math.sqrt(dx * dx + dy * dy);
            if (edgeLen < 2.5) return;

            const minX = Math.min(sx, tx);
            const maxX = Math.max(sx, tx);
            const minY = Math.min(sy, ty);
            const maxY = Math.max(sy, ty);
            if (
              maxX < visibleBounds.x - 160 ||
              minX > visibleBounds.x + visibleBounds.width + 160 ||
              maxY < visibleBounds.y - 160 ||
              minY > visibleBounds.y + visibleBounds.height + 160
            ) {
              return;
            }

            const srcSpawn = srcObj.spawnP ?? 0;
            const tgtSpawn = tgtObj.spawnP ?? 0;
            const edgeSpawnAlpha = Math.min(srcSpawn, tgtSpawn);
            if (edgeSpawnAlpha < 0.05) return;

            const isCall = edge.type === 'call';
            const isBridge = edge.type === 'network_bridge';
            const isImport = edge.type === 'import';
            const isHierarchy = edge.type === 'hierarchy' || !edge.type;

            let mergeEdgeFade = 1.0;
            if (isHierarchy) {
              const childM = Math.max(srcObj.mergeProgress || 0, tgtObj.mergeProgress || 0);
              mergeEdgeFade = Math.max(0, 1 - childM * 1.65);
            } else {
              mergeEdgeFade = Math.min(1, edgeLen / Math.max(18, (srcObj.worldRadius + tgtObj.worldRadius) * 0.6));
            }
            if (mergeEdgeFade < 0.02) return;

            const isHoveredHighlight = currentActiveRay?.activeE?.has(edge.id);
            const isDimmedByRay = currentActiveRay && !isHoveredHighlight;

            const qx1 = Math.round(sx * 0.25);
            const qy1 = Math.round(sy * 0.25);
            const qx2 = Math.round(tx * 0.25);
            const qy2 = Math.round(ty * 0.25);
            const pairKey = (qx1 < qx2 || (qx1 === qx2 && qy1 <= qy2))
              ? `${edge.type || 'hierarchy'}:${qx1},${qy1}-${qx2},${qy2}`
              : `${edge.type || 'hierarchy'}:${qx2},${qy2}-${qx1},${qy1}`;

            if (!isHoveredHighlight && !isBridge) {
              if (drawnConduits.has(pairKey)) return;
              drawnConduits.add(pairKey);
            }

            const bundleCount = conduitBundleCounts.get(pairKey) || 1;
            const bundleBoost = bundleCount > 1 ? (1.0 + Math.min(1.25, Math.log2(bundleCount) * 0.35)) : 1.0;

            const srcMass = getEffectiveMass(srcObj);
            const tgtMass = getEffectiveMass(tgtObj);
            const combinedMass = srcMass + tgtMass;
            const massConduitBoost = 1.0 + Math.min(0.75, Math.pow(Math.max(0, combinedMass), 0.38) * 0.14);

            let baseLineWidth = THEME.edges.widthHierarchy;
            if (isCall) baseLineWidth = purpleLineWidth;
            else if (isBridge) baseLineWidth = bridgeLineWidth;
            else if (isImport) baseLineWidth = Math.max(1.0, purpleLineWidth * 0.85);

            let edgeColor = hexToNumber(
              isCall
                ? THEME.edges.call
                : isBridge
                  ? THEME.edges.network_bridge
                  : isImport
                    ? THEME.edges.import
                    : THEME.edges.hierarchy
            );
            let edgeAlpha = Math.min(0.92, THEME.edges.opacityNormal * zoomAlphaBoost) * edgeSpawnAlpha * mergeEdgeFade;
            let edgeWidth = Math.max(0.35 / Math.max(0.01, zoom), baseLineWidth * edgeZoomBoost * massConduitBoost * bundleBoost);

            if (isHoveredHighlight) {
              edgeColor = hexToNumber(
                isCall
                  ? '#c084fc'
                  : isBridge
                    ? '#00ffff'
                    : isImport
                      ? THEME.edges.importGlow
                      : THEME.edges.hierarchyGlow
              );
              edgeAlpha = 1.0 * mergeEdgeFade;
              edgeWidth = Math.max(0.55 / Math.max(0.01, zoom), selectedLineWidth * edgeZoomBoost * massConduitBoost * bundleBoost);
            } else if (isDimmedByRay) {
              edgeAlpha = THEME.edges.opacityDimmed * edgeSpawnAlpha * mergeEdgeFade;
            } else if (query.length > 0) {
              edgeAlpha *= 0.35;
            }

            edgeLayer.moveTo(Math.round(sx), Math.round(sy));
            edgeLayer.lineTo(Math.round(tx), Math.round(ty));
            edgeLayer.stroke({ width: edgeWidth, color: edgeColor, alpha: edgeAlpha });

            // Traveling energy photons exclusively on network bridges (matches original IDE)
            if (isBridge && edgeSpawnAlpha > 0.4 && mergeEdgeFade > 0.2 && allowPhotons) {
              const bridgeGlowWidth = Math.max(3.2 * bridgeLineWidth, 4.0) * edgeZoomBoost * massConduitBoost * bundleBoost;
              edgeLayer.moveTo(Math.round(sx), Math.round(sy));
              edgeLayer.lineTo(Math.round(tx), Math.round(ty));
              edgeLayer.stroke({ width: bridgeGlowWidth, color: 0x00f0ff, alpha: 0.18 * edgeSpawnAlpha * mergeEdgeFade });

              for (let pIdx = 0; pIdx < 2; pIdx++) {
                const photonT = ((frameCount * 0.018 * animSpeed) + (pIdx * 0.5)) % 1.0;
                const px = sx + (tx - sx) * photonT;
                const py = sy + (ty - sy) * photonT;

                bridgePhotonLayer.circle(Math.round(px), Math.round(py), Math.max(1.5, bridgeLineWidth * 1.4) * edgeZoomBoost * massConduitBoost);
                bridgePhotonLayer.fill({ color: 0xffffff, alpha: 0.95 * mergeEdgeFade });
                bridgePhotonLayer.circle(Math.round(px), Math.round(py), Math.max(3.0, bridgeLineWidth * 2.8) * edgeZoomBoost * massConduitBoost);
                bridgePhotonLayer.fill({ color: 0x00f0ff, alpha: 0.35 * mergeEdgeFade });
              }
            }
          });

          // G. PROCEDURAL CELESTIAL ORBS & CRISP HIGH-RES LABELS
          nodeLayer.alpha = 1.0;
          labelLayer.alpha = 1.0;
          labelLayer.visible = allowLabels;

          currentGraphNodes.forEach(node => {
            const obj = spriteMap.get(node.id);
            if (!obj || typeof node.x !== 'number' || isNaN(node.x)) return;

            const nType = node.data?.nodeType || node.nodeType;
            const isFolder = nType === 'folder';
            const isFile = nType === 'file';
            const m = obj.mergeProgress;
            const p = obj.spawnP;
            const childMergeAlpha = obj.childMergeAlpha;

            const finalX = Math.round(obj.rx);
            const finalY = Math.round(obj.ry);

            obj.sprite.x = finalX;
            obj.sprite.y = finalY;
            obj.sprite.scale.set(obj.currentScale);
            obj.sprite.visible = p > 0.01 && childMergeAlpha > 0.01;
            obj.sprite.eventMode = (!obj.isSpawned || m > 0.45) ? 'none' : 'static';

            const orbTextBoost = 1.0 + ((obj.massSwell || 1) - 1) * 0.28;
            const nodeLabelScale = baseTextZoomScale * orbTextBoost;

            const cullMargin = 180 * nodeLabelScale;
            const inFrustum = (
              finalX >= visibleBounds.x - cullMargin &&
              finalX <= visibleBounds.x + visibleBounds.width + cullMargin &&
              finalY >= visibleBounds.y - cullMargin &&
              finalY <= visibleBounds.y + visibleBounds.height + cullMargin
            );

            obj.label.scale.set(nodeLabelScale);
            obj.label.x = finalX;
            obj.label.y = finalY + obj.worldRadius + (5 * nodeLabelScale);

            const folderZoomAlpha = Math.max(0, Math.min(1, (zoom - folderLabelZoom * 0.85) / Math.max(0.02, folderLabelZoom * 0.25)));
            const fileZoomAlpha = Math.max(0, Math.min(1, (zoom - fileLabelZoom * 0.85) / Math.max(0.02, fileLabelZoom * 0.25)));
            const funcZoomAlpha = Math.max(0, Math.min(1, (zoom - funcLabelZoom * 0.85) / Math.max(0.02, funcLabelZoom * 0.25)));

            const showFolderText = isFolder && folderZoomAlpha > 0.01 && m < 0.22;
            const showFileText = isFile && fileZoomAlpha > 0.01 && m < 0.22;
            const showFuncText = !isFolder && !isFile && funcZoomAlpha > 0.01 && m < 0.16;
            const isTextVisible = allowLabels && (showFolderText || showFileText || showFuncText);

            const isSelected = currentSelectedId === node.id;
            const isHoveredHighlight = currentActiveRay?.activeN?.has(node.id);
            const isSearchMatch = query.length > 0 && (node.name || '').toLowerCase().includes(query);

            obj.label.visible = allowLabels && inFrustum && (isTextVisible || isSelected || isSearchMatch) && p > 0.85;

            const isDimmedByRay = currentActiveRay && !isHoveredHighlight;
            const isDimmedBySearch = query.length > 0 && !isSearchMatch;

            let baseAlpha = 1.0;
            if (isSelected || isSearchMatch) {
              baseAlpha = 1.0;
            } else if (isDimmedByRay) {
              baseAlpha = THEME.edges.opacityDimmed;
            } else if (isDimmedBySearch) {
              baseAlpha = 0.16;
            }

            const nodeZoomAlpha = isFolder ? folderZoomAlpha : isFile ? fileZoomAlpha : funcZoomAlpha;
            const labelMergeAlpha = (isSelected || isSearchMatch) ? 1.0 : (Math.max(0, 1 - m * 4.8) * nodeZoomAlpha);

            obj.sprite.alpha = baseAlpha * childMergeAlpha;
            obj.label.alpha = baseAlpha * labelMergeAlpha;

            if (isSelected) {
              obj.sprite.tint = 0x67e8f9;
            } else if (isHoveredHighlight) {
              obj.sprite.tint = 0x60a5fa;
            } else {
              obj.sprite.tint = obj.color;
            }
          });
        } catch (err) {
          console.error('[Neuron Spatial Canvas] Tick error recovered:', err);
        }
      });

      const handleCenterCamera = () => {
        if (!viewportRef.current || !simDataRef.current?.nodes?.length) return;
        const nodes = simDataRef.current.nodes;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        nodes.forEach(n => {
          if (typeof n.x === 'number' && !isNaN(n.x) && n.isSpawned !== false) {
            minX = Math.min(minX, n.x);
            maxX = Math.max(maxX, n.x);
            minY = Math.min(minY, n.y);
            maxY = Math.max(maxY, n.y);
          }
        });
        if (minX === Infinity) {
          minX = -200; maxX = 200; minY = -200; maxY = 200;
        }
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        const spanW = Math.max(250, maxX - minX + 180);
        const spanH = Math.max(250, maxY - minY + 180);
        const scrW = Math.max(100, app.screen.width);
        const scrH = Math.max(100, app.screen.height);
        const fitZoom = Math.max(0.08, Math.min(1.2, Math.min(scrW / spanW, scrH / spanH) * 0.85));

        viewportRef.current.animate({
          position: { x: cx, y: cy },
          scale: fitZoom,
          time: 550,
          ease: 'easeInOutQuad'
        });
      };

      const handleForceSyncResize = () => {
        if (!containerRef.current || !appRef.current?.renderer) return;
        const w = Math.max(1, Math.floor(containerRef.current.clientWidth || 0));
        const h = Math.max(1, Math.floor(containerRef.current.clientHeight || 0));
        if (w <= 1 || h <= 1) return;

        const prevC = viewport ? { x: viewport.center.x, y: viewport.center.y } : null;
        if (appRef.current.screen.width !== w || appRef.current.screen.height !== h) {
          appRef.current.renderer.resize(w, h);
          if (appRef.current.stage) {
            appRef.current.stage.hitArea = appRef.current.screen;
          }
          if (viewport) {
            viewport.resize(w, h, 300000, 300000);
            if (prevC && !isNaN(prevC.x) && !isNaN(prevC.y)) {
              viewport.moveCenter(prevC.x, prevC.y);
            }
            viewport.update(0);
          }
        }
        try {
          appRef.current.render();
        } catch {}
      };

      const resizeObserver = new ResizeObserver(handleForceSyncResize);
      resizeObserver.observe(containerRef.current);

      window.addEventListener('resize', handleForceSyncResize);
      window.addEventListener('neuron-panel-visible', handleForceSyncResize);
      window.addEventListener('neuron-center-camera', handleCenterCamera);

      return () => {
        window.removeEventListener('pointerup', handleGlobalPointerUp);
        window.removeEventListener('resize', handleForceSyncResize);
        window.removeEventListener('neuron-panel-visible', handleForceSyncResize);
        window.removeEventListener('neuron-center-camera', handleCenterCamera);
        resizeObserver.disconnect();
      };
    };

    let cleanupEvents = null;
    initPixi().then((cleanupFn) => {
      if (isMounted) {
        cleanupEvents = cleanupFn;
      } else {
        cleanupFn?.();
      }
    });

    return () => {
      isMounted = false;
      cleanupEvents?.();
      cleanupCanvasListeners?.();
      if (appRef.current) {
        try {
          appRef.current.destroy(true, { children: true });
        } catch {}
        appRef.current = null;
      }
      viewportRef.current = null;
      spriteMap.clear();
    };
  }, [simDataRef, contextEpoch]);

  const showMinimap = settings?.spatialMinimap ?? true;

  return (
    <div
      className="spatial-canvas-viewport"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div ref={containerRef} className="w-full h-full relative outline-none overflow-hidden" />

      {/* Minimalist Obsidian Hover Overview (Matches Original IDE PaneContent) */}
      {hoveredNode && (
        <div
          className="absolute top-3 right-3 max-w-xs z-30 border rounded-none p-2.5 pointer-events-none select-none flex flex-col gap-1"
          style={{
            backgroundColor: '#161719',
            borderColor: '#242628',
            boxShadow: 'none'
          }}
        >
          <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#f8fafc] leading-tight">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{
                backgroundColor:
                  hoveredNode.data?.risk === 'high'
                    ? THEME.nodes.highRisk
                    : hoveredNode.data?.risk === 'medium'
                      ? THEME.nodes.mediumRisk
                      : THEME.nodes[hoveredNode.data?.nodeType || hoveredNode.nodeType] || THEME.nodes.function
              }}
            />
            <span className="truncate">{hoveredNode.name}</span>
            <span className="text-[9px] text-[#64748b] uppercase ml-auto shrink-0">
              {hoveredNode.data?.nodeType || hoveredNode.nodeType}
            </span>
          </div>
          {hoveredNode.data?.filePath && (
            <div className="font-mono text-[10px] text-[#64748b] truncate leading-tight">
              {hoveredNode.data.filePath.replace(/\\/g, '/')}
            </div>
          )}
          {hoveredNode.data?.loc !== undefined && (
            <div className="font-mono text-[10px] text-[#94a3b8]">
              {hoveredNode.data.loc} LOC
              {hoveredNode.data?.complexity ? ` · C:${hoveredNode.data.complexity}` : ''}
            </div>
          )}
        </div>
      )}

      {/* Exact 136x84 Zero-Text Spatial Radar Minimap */}
      {showMinimap && (
        <SpatialMinimap simDataRef={simDataRef} />
      )}
    </div>
  );
}
