// vscode-extension/webview/canvas/PixiSpatialCanvas.jsx
import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as PIXI from 'pixi.js';
import { Viewport } from 'pixi-viewport';
import SpatialMinimap from '../components/SpatialMinimap';

export const THEME = {
  nodes: {
    folder: '#e4ef61',
    file: '#3b82f6',
    function: '#8b5cf6',
    class: '#ec4899',
    superNode: '#06b6d4'
  },
  sizes: {
    folder: 44,
    file: 26,
    function: 14
  },
  edges: {
    hierarchy: '#6d6d6d',
    call: '#9f00ad',
    network_bridge: '#00f0ff',
    import: '#3b82f6'
  },
  nebula: {
    blurRadius: 35,
    padding: 80,
    strokeWidth: 80,
    fillOpacity: 0.08,
    strokeOpacity: 0.2,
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
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) - h) + str.charCodeAt(i);
    h |= 0;
  }
  return (Math.abs(h) % 1000) / 1000;
};

// Andrew's Monotone Chain 2D Convex Hull for Dynamic Cluster Nebulas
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

// Elastic bounce pop easing function for celestial emergence
const easeOutBack = (x) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

const CIRCLE_TEX_RADIUS = 256;

export default function PixiSpatialCanvas({
  simDataRef,
  onDragStart,
  onDragMove,
  onDragEnd,
  onNodeClick,
  activeFilePath,
  selectedNodeId,
  searchQuery,
  settings,
  stats
}) {
  const containerRef = useRef(null);
  const pixiAppRef = useRef(null);
  const viewportRef = useRef(null);
  const layersRef = useRef({});
  const spriteMapRef = useRef(new Map());
  const circleTextureRef = useRef(null);
  const animFrameRef = useRef(null);
  const [hoveredNode, setHoveredNode] = useState(null);

  // Live Configurable Settings
  const lineScale = Math.max(0.1, Number(settings?.spatialLineScale ?? 2.5));
  const nodeScale = Math.max(0.1, Number(settings?.spatialNodeScale ?? 1.0));
  const textScale = Math.max(0.1, Number(settings?.spatialTextScale ?? 1.0));
  const folderZoom = Math.max(0.01, Number(settings?.spatialFolderLabelZoom ?? 0.05));
  const fileZoom = Math.max(0.01, Number(settings?.spatialFileLabelZoom ?? 0.25));
  const funcZoom = Math.max(0.01, Number(settings?.spatialFuncLabelZoom ?? 1.2));
  const lod1 = Math.max(0.01, Number(settings?.spatialLod1Zoom ?? 0.35));
  const lod2 = Math.max(0.005, Number(settings?.spatialLod2Zoom ?? 0.07));
  const lod3 = Math.max(0.001, Number(settings?.spatialLod3Zoom ?? 0.03));
  const lod4 = Math.max(0.0005, Number(settings?.spatialLod4Zoom ?? 0.001));
  const showMinimap = settings?.spatialMinimap ?? true;

  // Initialize Pixi Application, Textures, and Viewport
  useEffect(() => {
    let isMounted = true;
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const app = new PIXI.Application();

    app.init({
      width,
      height,
      backgroundColor: 0x0c0d0f,
      antialias: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
      powerPreference: 'high-performance'
    }).then(() => {
      if (!isMounted) {
        app.destroy(true, { children: true });
        return;
      }

      container.appendChild(app.canvas);
      pixiAppRef.current = app;

      // Generate pristine, ultra-crisp circle texture (no stroke, pure white fill)
      const circleGfx = new PIXI.Graphics().circle(0, 0, CIRCLE_TEX_RADIUS).fill(0xffffff);
      circleTextureRef.current = app.renderer.generateTexture(circleGfx);

      // Create Viewport
      const viewport = new Viewport({
        screenWidth: width,
        screenHeight: height,
        worldWidth: 10000,
        worldHeight: 10000,
        events: app.renderer.events
      });

      app.stage.addChild(viewport);
      viewportRef.current = viewport;

      viewport
        .drag({ wheel: false })
        .pinch()
        .wheel()
        .decelerate({ friction: 0.88 })
        .clampZoom({ minScale: 0.0005, maxScale: 8.0 });

      viewport.moveCenter(0, 0);
      viewport.setZoom(0.85);

      viewport.on('pointertap', (e) => {
        if (e.target === viewport) {
          onNodeClick?.(null);
        }
      });

      // Create Container Layers in Depth-Optimized Pipeline
      const nebulaLayer = new PIXI.Graphics();
      const edgeLayer = new PIXI.Graphics();
      const photonLayer = new PIXI.Graphics();
      const overlayLayer = new PIXI.Graphics();
      const nodeLayer = new PIXI.Container();
      const labelLayer = new PIXI.Container();

      const blurFilter = new PIXI.BlurFilter();
      blurFilter.blur = THEME.nebula.blurRadius;
      nebulaLayer.filters = [blurFilter];

      viewport.addChild(nebulaLayer);
      viewport.addChild(edgeLayer);
      viewport.addChild(photonLayer);
      viewport.addChild(overlayLayer);
      viewport.addChild(nodeLayer);
      viewport.addChild(labelLayer);

      layersRef.current = {
        nebulaLayer,
        edgeLayer,
        photonLayer,
        overlayLayer,
        nodeLayer,
        labelLayer
      };
    });

    const handleResize = () => {
      if (!pixiAppRef.current || !containerRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      if (w > 0 && h > 0) {
        pixiAppRef.current.renderer.resize(w, h);
        viewportRef.current?.resize(w, h);
      }
    };

    window.addEventListener('resize', handleResize);

    const handleCenterCamera = () => {
      if (!viewportRef.current || !simDataRef.current?.nodes?.length) return;
      const nodes = simDataRef.current.nodes;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      nodes.forEach(n => {
        if (typeof n.x === 'number') {
          minX = Math.min(minX, n.x);
          maxX = Math.max(maxX, n.x);
          minY = Math.min(minY, n.y);
          maxY = Math.max(maxY, n.y);
        }
      });
      if (minX !== Infinity) {
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        viewportRef.current.animate({
          position: { x: cx, y: cy },
          scale: 0.75,
          time: 600,
          ease: 'easeInOutQuad'
        });
      }
    };

    window.addEventListener('neuron-center-camera', handleCenterCamera);

    return () => {
      isMounted = false;
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('neuron-center-camera', handleCenterCamera);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (pixiAppRef.current) {
        pixiAppRef.current.destroy(true, { children: true });
        pixiAppRef.current = null;
      }
    };
  }, []);

  // Main 60 FPS Render & Celestial LOD Animation Loop
  useEffect(() => {
    let frameCount = 0;
    let draggingNodeId = null;

    // Topology Hierarchy Cache
    let cachedSig = '';
    let parentMap = new Map();
    let childrenListMap = new Map();
    let topDownOrder = [];
    let bottomUpOrder = [];
    let nodeMetaMap = new Map();
    let cachedNebulaHulls = [];

    const rebuildHierarchy = (nodes, edges) => {
      const sig = `${nodes.length}:${edges.length}`;
      if (sig === cachedSig) return;
      cachedSig = sig;

      parentMap = new Map();
      childrenListMap = new Map();
      topDownOrder = [];
      nodeMetaMap = new Map();

      // Trace hierarchy edges (parent -> child)
      edges.forEach(e => {
        if (e.type === 'hierarchy') {
          const sId = typeof e.source === 'object' ? e.source.id : e.source;
          const tId = typeof e.target === 'object' ? e.target.id : e.target;
          parentMap.set(tId, sId);
          if (!childrenListMap.has(sId)) childrenListMap.set(sId, []);
          childrenListMap.get(sId).push(tId);
        }
      });

      // Topological BFS Queue
      const visited = new Set();
      const queue = [];

      // Find root nodes (no parents)
      nodes.forEach(n => {
        if (!parentMap.has(n.id)) {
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

      bottomUpOrder = [...topDownOrder].reverse();

      // Store node roles and stagger
      nodes.forEach(n => {
        const isRoot = !parentMap.has(n.id);
        const h = hashString01(n.id);
        const stagger = (h - 0.5) * 0.035;

        if (n.tier === 0 || n.nodeType === 'folder') {
          nodeMetaMap.set(n.id, {
            role: isRoot ? 'primaryRoot' : 'folder',
            stagger
          });
        } else if (n.tier === 1 || n.nodeType === 'file') {
          nodeMetaMap.set(n.id, {
            role: 'file',
            stagger
          });
        } else {
          nodeMetaMap.set(n.id, {
            role: 'function',
            stagger
          });
        }
      });
    };

    const renderLoop = () => {
      animFrameRef.current = requestAnimationFrame(renderLoop);
      frameCount++;

      const app = pixiAppRef.current;
      const viewport = viewportRef.current;
      const layers = layersRef.current;
      const circleTex = circleTextureRef.current;
      if (!app || !viewport || !layers.edgeLayer || !circleTex) return;

      const zoom = viewport.scale.x;
      const nodes = simDataRef.current?.nodes || [];
      const edges = simDataRef.current?.edges || [];
      const spriteMap = spriteMapRef.current;

      rebuildHierarchy(nodes, edges);

      const visibleBounds = viewport.getVisibleBounds();

      // Dynamic zoom line and text scaling
      const zoomRatio = 0.45 / Math.max(0.015, zoom);
      const dynamicZoomLineScale = (zoom < 0.45
        ? Math.pow(zoomRatio, 0.68)
        : Math.pow(zoomRatio, 0.42)) * lineScale;

      const textZoomRatio = 0.70 / Math.max(0.02, zoom);
      const baseTextZoomScale = (zoom < 0.70
        ? Math.pow(textZoomRatio, 0.66)
        : Math.pow(textZoomRatio, 0.48)) * textScale;

      // -----------------------------------------------------------------------
      // Synchronize Node Sprites (Created once via Texture, Zero Stroke)
      // -----------------------------------------------------------------------
      nodes.forEach(node => {
        let entry = spriteMap.get(node.id);

        if (!entry) {
          // Native PIXI.Sprite backed by high-res circle texture (NO WHITE OUTLINES)
          const sprite = new PIXI.Sprite(circleTex);
          sprite.anchor.set(0.5);
          sprite.eventMode = 'static';
          sprite.cursor = 'pointer';

          // Node Dragging Handlers
          let isDragging = false;
          let dragOriginScreen = { x: 0, y: 0 };

          sprite.on('pointerdown', (e) => {
            if (e.button !== 0) return;
            e.stopPropagation();

            isDragging = true;
            draggingNodeId = node.id;
            dragOriginScreen = { x: e.global.x, y: e.global.y };

            if (viewport.plugins) {
              viewport.plugins.pause('drag');
            }
            viewport.pause = true;

            const pos = viewport.toWorld(e.global);
            onDragStart(node.id, pos.x, pos.y);
          });

          sprite.on('globalpointermove', (e) => {
            if (isDragging && draggingNodeId === node.id) {
              const pos = viewport.toWorld(e.global);
              onDragMove(node.id, pos.x, pos.y);
            }
          });

          const handlePointerUp = (e) => {
            if (isDragging) {
              isDragging = false;
              draggingNodeId = null;

              if (viewport.plugins) {
                viewport.plugins.resume('drag');
              }
              viewport.pause = false;

              onDragEnd(node.id);

              // Use mouse screen displacement to cleanly distinguish click vs drag
              const curX = e?.global ? e.global.x : dragOriginScreen.x;
              const curY = e?.global ? e.global.y : dragOriginScreen.y;
              const dx = curX - dragOriginScreen.x;
              const dy = curY - dragOriginScreen.y;
              const distMoved = Math.sqrt(dx * dx + dy * dy);
              if (distMoved < 8) {
                onNodeClick(node);
              }
            }
          };

          sprite.on('pointerup', handlePointerUp);
          sprite.on('pointerupoutside', handlePointerUp);

          sprite.on('pointertap', (e) => {
            if (e.button === 0) {
              e.stopPropagation();
              onNodeClick(node);
            }
          });

          sprite.on('pointerover', () => {
            setHoveredNode(node);
          });

          sprite.on('pointerout', () => {
            setHoveredNode(null);
          });

          // Text Label with drop-shadow
          const label = new PIXI.Text({
            text: node.name,
            style: {
              fontFamily: 'monospace',
              fontSize: 11,
              fill: 0xffffff,
              align: 'center',
              dropShadow: {
                color: 0x000000,
                blur: 3,
                distance: 1
              }
            }
          });
          label.anchor.set(0.5, 0);
          label.eventMode = 'none';

          layers.nodeLayer.addChild(sprite);
          layers.labelLayer.addChild(label);

          // Compute Base Celestial Radius: Folder Sun (44), File Planet (26), Function Moon (14)
          const isFolder = node.nodeType === 'folder' || node.tier === 0 || node.data?.nodeType === 'folder';
          const isFile = node.nodeType === 'file' || node.tier === 1 || node.data?.nodeType === 'file';
          const baseSize = isFolder ? THEME.sizes.folder : isFile ? THEME.sizes.file : THEME.sizes.function;
          const targetScale = baseSize / CIRCLE_TEX_RADIUS;

          // Pure Solid Tint
          const hexColor = hexToNumber(THEME.nodes[node.nodeType] || (node.tier === 0 ? THEME.nodes.folder : node.tier === 1 ? THEME.nodes.file : THEME.nodes.function));
          sprite.tint = hexColor;

          sprite.scale.set(0);
          sprite.visible = false;
          label.visible = false;

          entry = {
            id: node.id,
            sprite,
            label,
            node,
            baseSize,
            targetScale,
            hexColor,
            isMerged: false,
            mergeProgress: 0,
            absorbedMass: 0,
            worldRadius: 0,
            spawnP: node.spawnProgress || 0,
            isSpawned: !!node.isSpawned,
            rx: typeof node.x === 'number' ? node.x : 0,
            ry: typeof node.y === 'number' ? node.y : 0
          };

          spriteMap.set(node.id, entry);
        }
      });

      // -----------------------------------------------------------------------
      // PASS 1 (Top-Down): Procedural LOD Camera Thresholds & Merge State
      // -----------------------------------------------------------------------
      const frameMassAccum = new Map();

      for (let i = 0; i < topDownOrder.length; i++) {
        const id = topDownOrder[i];
        const entry = spriteMap.get(id);
        if (!entry) continue;

        let targetMerge = 0;
        const meta = nodeMetaMap.get(id);

        if (meta && meta.role !== 'primaryRoot' && draggingNodeId !== id) {
          let threshold = 0;
          if (meta.role === 'function') {
            threshold = lod1 * (1 + meta.stagger);
          } else if (meta.role === 'file') {
            threshold = lod2 * (1 + meta.stagger);
          } else if (meta.role === 'folder') {
            threshold = lod3 * (1 + meta.stagger);
          }

          if (threshold > 0) {
            const hyst = Math.max(0.002, threshold * 0.04);
            if (entry.isMerged === undefined) {
              entry.isMerged = zoom < threshold;
              entry.mergeProgress = entry.isMerged ? 1.0 : 0.0;
            } else if (!entry.isMerged && zoom < threshold - hyst) {
              entry.isMerged = true;
            } else if (entry.isMerged && zoom > threshold + hyst) {
              entry.isMerged = false;
            }
            targetMerge = entry.isMerged ? 1.0 : 0.0;
          }
        }

        // Smooth procedural merge interpolation
        const prevM = entry.mergeProgress ?? 0;
        const diff = targetMerge - prevM;
        if (Math.abs(diff) > 0.001) {
          const step = Math.sign(diff) * Math.max(0.025, Math.abs(diff) * 0.18);
          entry.mergeProgress = Math.abs(step) >= Math.abs(diff) ? targetMerge : prevM + step;
        } else {
          entry.mergeProgress = targetMerge;
        }

        frameMassAccum.set(id, 0);
      }

      // -----------------------------------------------------------------------
      // PASS 2 (Bottom-Up): Compute Absorbed Mass, Squeeze Scale & Alpha
      // -----------------------------------------------------------------------
      for (let i = 0; i < bottomUpOrder.length; i++) {
        const id = bottomUpOrder[i];
        const entry = spriteMap.get(id);
        if (!entry) continue;

        const node = entry.node;
        if (node.isSpawned && (node.spawnProgress || 0) < 1) {
          node.spawnProgress = Math.min(1, (node.spawnProgress || 0) + 0.038);
        }

        const p = Math.max(0, Math.min(1, node.spawnProgress || 0));
        const isSpawned = !!node.isSpawned && p > 0.01;
        const bounceMultiplier = isSpawned ? easeOutBack(p) : 0;
        entry.spawnP = p;
        entry.spawnProgress = p;
        entry.isSpawned = isSpawned;

        const m = entry.mergeProgress;
        const pId = parentMap.get(id);

        if (pId && frameMassAccum.has(pId)) {
          if (m > 0.001) {
            const transfer = m * m * (1.0 + (frameMassAccum.get(id) || 0));
            frameMassAccum.set(pId, (frameMassAccum.get(pId) || 0) + transfer);
          }
        }

        const targetMass = frameMassAccum.get(id) || 0;
        entry.absorbedMass += (targetMass - entry.absorbedMass) * 0.25;

        // Parent orbs swell slightly in world space when absorbing children
        const massSwell = 1.0 + Math.min(2.5, Math.pow(Math.max(0, entry.absorbedMass), 0.52) * 0.35);

        // Children shrink and fade when merging
        let childMergeScale = 1.0;
        let childMergeAlpha = 1.0;
        if (m > 0.35) {
          const coreT = Math.min(1, (m - 0.35) / 0.65);
          childMergeScale = 1.0 - (coreT * coreT * (3 - 2 * coreT)) * 0.88;
        }
        if (m > 0.50) {
          const alphaT = Math.min(1, (m - 0.50) / 0.48);
          childMergeAlpha = 1.0 - alphaT * alphaT;
        }

        entry.currentScale = entry.targetScale * Math.max(0, bounceMultiplier) * nodeScale * massSwell * childMergeScale;
        entry.worldRadius = CIRCLE_TEX_RADIUS * entry.currentScale;
        entry.childMergeAlpha = childMergeAlpha;
        entry.massSwell = massSwell;
      }

      // -----------------------------------------------------------------------
      // PASS 3 (Top-Down): Interpolate Rendered Position cleanly into Parent
      // -----------------------------------------------------------------------
      for (let i = 0; i < topDownOrder.length; i++) {
        const id = topDownOrder[i];
        const entry = spriteMap.get(id);
        if (!entry) continue;

        const node = entry.node;
        const homeX = typeof node.x === 'number' && !isNaN(node.x) ? node.x : 0;
        const homeY = typeof node.y === 'number' && !isNaN(node.y) ? node.y : 0;

        const pId = parentMap.get(id);
        const parentEntry = pId ? spriteMap.get(pId) : null;
        const m = entry.mergeProgress;
        const isSpawned = entry.isSpawned;

        if (!isSpawned && parentEntry) {
          // Unspawned children anchor invisibly at parent's rendered coordinates
          entry.rx = parentEntry.rx;
          entry.ry = parentEntry.ry;
        } else if (parentEntry && m > 0.001 && draggingNodeId !== id) {
          const px = parentEntry.rx;
          const py = parentEntry.ry;
          const dx = homeX - px;
          const dy = homeY - py;
          const pullEase = m * m * (3 - 2 * m);

          entry.rx = px + dx * (1 - pullEase);
          entry.ry = py + dy * (1 - pullEase);
        } else {
          entry.rx = homeX;
          entry.ry = homeY;
        }

        node.rx = entry.rx;
        node.ry = entry.ry;
        node.mergeProgress = m;
        node.absorbedMass = entry.absorbedMass || 0;
        node.isSpawned = isSpawned;
        node.spawnProgress = p;
      }

      // -----------------------------------------------------------------------
      // DYNAMIC ML NEBULA CONVEX HULLS (Synchronized With Procedural Merging)
      // -----------------------------------------------------------------------
      layers.nebulaLayer.clear();
      let drewAnyNebula = false;

      if (zoom <= 1.65) {
        const closeUpFade = zoom > 1.15 ? Math.max(0, 1 - (zoom - 1.15) / 0.50) : 1.0;
        const nebulaZoomScale = Math.pow(0.45 / Math.max(0.02, zoom), 0.25) * nodeScale;
        const nebulaColors = THEME.nebula?.colors || [];

        if (frameCount % 3 === 0 || cachedNebulaHulls.length === 0) {
          cachedNebulaHulls = [];
          const groups = {};
          const groupWeights = {};

          nodes.forEach(n => {
            const comm = n.data?.community;
            const entry = spriteMap.get(n.id);
            if (comm === undefined || comm === null || !entry || !n.isSpawned || (n.spawnProgress || 0) <= 0.3) return;

            const m = entry.mergeProgress ?? 0;
            const pId = parentMap.get(n.id);
            const parentEntry = pId ? spriteMap.get(pId) : null;
            const sameCommParent = parentEntry && parentEntry.node?.data?.community === comm;

            // If this node has fully merged into a parent of the SAME community, the parent orb already carries the hull
            if (sameCommParent && m > 0.94) return;

            // If merging into a parent of a DIFFERENT community, smoothly fade this node's contribution
            const memberWeight = (!sameCommParent && parentEntry) ? Math.max(0, 1 - m * 1.15) : (1 - m * 0.4);
            if (memberWeight <= 0.04) return;

            if (!groups[comm]) {
              groups[comm] = [];
              groupWeights[comm] = 0;
            }
            groups[comm].push({ entry, m, sameCommParent, memberWeight });
            if (memberWeight > groupWeights[comm]) {
              groupWeights[comm] = memberWeight;
            }
          });

          const baseNebulaPad = (THEME.nebula?.padding || 80) * 0.55 * nebulaZoomScale;
          const NEBULA_ANGLES = 12;

          Object.entries(groups).forEach(([commId, entries]) => {
            if (entries.length === 0 || nebulaColors.length === 0) return;
            const commAlphaWeight = Math.min(1, groupWeights[commId] || 0) * closeUpFade;
            if (commAlphaWeight <= 0.02) return;

            const pts = [];
            for (let i = 0; i < entries.length; i++) {
              const { entry: o, m, memberWeight } = entries[i];
              // Dynamic halo radius around each orb that swells with worldRadius and contracts as children merge in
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
              const fillAlpha = (THEME.nebula?.fillOpacity || 0.08) * commAlphaWeight;
              const strokeAlpha = (THEME.nebula?.strokeOpacity || 0.20) * commAlphaWeight;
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

          // Render a C1-continuous rounded B-spline curve through the convex hull midpoints
          const startMidX = (hull[hLen - 1][0] + hull[0][0]) * 0.5;
          const startMidY = (hull[hLen - 1][1] + hull[0][1]) * 0.5;
          layers.nebulaLayer.moveTo(startMidX, startMidY);

          for (let idx = 0; idx < hLen; idx++) {
            const curr = hull[idx];
            const next = hull[(idx + 1) % hLen];
            const midX = (curr[0] + next[0]) * 0.5;
            const midY = (curr[1] + next[1]) * 0.5;
            layers.nebulaLayer.quadraticCurveTo(curr[0], curr[1], midX, midY);
          }
          layers.nebulaLayer.closePath();

          layers.nebulaLayer.fill({ color: hexToNumber(item.colorObj.fill), alpha: item.fillAlpha });
          layers.nebulaLayer.stroke({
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
      layers.nebulaLayer.visible = drewAnyNebula;

      // -----------------------------------------------------------------------
      // Render Overlay Rings (Active File, Selected Node & Hover Highlight Rings)
      // -----------------------------------------------------------------------
      layers.overlayLayer.clear();

      nodes.forEach(node => {
        const entry = spriteMap.get(node.id);
        if (!entry || !entry.isSpawned) return;

        const isSelected = selectedNodeId === node.id;
        const isActive = activeFilePath && node.data?.filePath && activeFilePath.endsWith(node.data.filePath);
        const isHovered = hoveredNode?.id === node.id;

        if ((isSelected || isActive || isHovered) && entry.childMergeAlpha > 0.05) {
          const rx = entry.rx;
          const ry = entry.ry;
          const r = entry.worldRadius + (isSelected ? 7 : isActive ? 5 : 4);

          // Outer reticle contour ring
          layers.overlayLayer.circle(rx, ry, r);
          layers.overlayLayer.stroke({
            width: (isSelected ? 2.8 : 2.0) * dynamicZoomLineScale,
            color: isSelected ? 0x00f0ff : isActive ? 0x38bdf8 : 0x60a5fa,
            alpha: 0.95 * entry.childMergeAlpha
          });

          // Soft radiant fill
          layers.overlayLayer.circle(rx, ry, Math.max(1, r - 2));
          layers.overlayLayer.fill({
            color: 0x00f0ff,
            alpha: (isSelected ? 0.20 : 0.12) * entry.childMergeAlpha
          });
        }
      });

      // -----------------------------------------------------------------------
      // Render Edge Conduits & Laser Photons
      // -----------------------------------------------------------------------
      layers.edgeLayer.clear();
      layers.photonLayer.clear();

      edges.forEach(edge => {
        const sId = typeof edge.source === 'object' ? edge.source.id : edge.source;
        const tId = typeof edge.target === 'object' ? edge.target.id : edge.target;
        const s = spriteMap.get(sId);
        const t = spriteMap.get(tId);
        if (!s || !t || !s.isSpawned || !t.isSpawned) return;

        const sSpawn = s.spawnP ?? 1;
        const tSpawn = t.spawnP ?? 1;
        const edgeSpawnAlpha = Math.min(sSpawn, tSpawn);
        if (edgeSpawnAlpha < 0.05) return;

        const sx = s.rx;
        const sy = s.ry;
        const tx = t.rx;
        const ty = t.ry;

        if (isNaN(sx) || isNaN(sy) || isNaN(tx) || isNaN(ty)) return;

        // Skip edges between orbs that have converged into the same parent
        const dx = tx - sx;
        const dy = ty - sy;
        const edgeLen = Math.sqrt(dx * dx + dy * dy);
        if (edgeLen < 3.0) return;

        // Frustum culling for edges
        const minX = Math.min(sx, tx);
        const maxX = Math.max(sx, tx);
        const minY = Math.min(sy, ty);
        const maxY = Math.max(sy, ty);
        if (
          maxX < visibleBounds.x - 100 ||
          minX > visibleBounds.x + visibleBounds.width + 100 ||
          maxY < visibleBounds.y - 100 ||
          minY > visibleBounds.y + visibleBounds.height + 100
        ) {
          return;
        }

        const isCall = edge.type === 'call';
        const isBridge = edge.type === 'network_bridge';
        const isImport = edge.type === 'import';
        const isHierarchy = edge.type === 'hierarchy' || !edge.type;

        let mergeEdgeFade = 1.0;
        if (isHierarchy) {
          const childM = Math.max(s.mergeProgress || 0, t.mergeProgress || 0);
          mergeEdgeFade = Math.max(0, 1 - childM * 1.65);
        } else {
          mergeEdgeFade = Math.min(1, edgeLen / Math.max(18, (s.worldRadius + t.worldRadius) * 0.6));
        }
        if (mergeEdgeFade < 0.02) return;

        let edgeWidth = (isBridge ? 2.0 : isCall ? 1.4 : isImport ? 1.2 : 1.0) * dynamicZoomLineScale;
        let edgeColor = hexToNumber(THEME.edges[edge.type] || THEME.edges.hierarchy);
        let edgeAlpha = (isBridge ? 0.85 : isCall ? 0.75 : 0.60) * Math.min(s.childMergeAlpha, t.childMergeAlpha) * edgeSpawnAlpha * mergeEdgeFade;

        if (edgeAlpha < 0.02) return;

        // Draw conduit line
        layers.edgeLayer.moveTo(sx, sy);
        layers.edgeLayer.lineTo(tx, ty);
        layers.edgeLayer.stroke({ width: edgeWidth, color: edgeColor, alpha: edgeAlpha });

        // Laser Photons on Bridges and Calls
        if ((isBridge || isCall) && edgeAlpha > 0.3) {
          for (let pIdx = 0; pIdx < 2; pIdx++) {
            const photonT = ((frameCount * 0.02) + (pIdx * 0.5)) % 1.0;
            const px = sx + (tx - sx) * photonT;
            const py = sy + (ty - sy) * photonT;

            layers.photonLayer.circle(px, py, Math.max(1.8, edgeWidth * 1.5));
            layers.photonLayer.fill({ color: 0xffffff, alpha: 0.95 * edgeAlpha });

            layers.photonLayer.circle(px, py, Math.max(3.5, edgeWidth * 2.8));
            layers.photonLayer.fill({ color: isBridge ? 0x00f0ff : 0xa855f7, alpha: 0.35 * edgeAlpha });
          }
        }
      });

      // -----------------------------------------------------------------------
      // Update Node Sprites & Text Labels
      // -----------------------------------------------------------------------
      nodes.forEach(node => {
        const entry = spriteMap.get(node.id);
        if (!entry) return;

        const isFolder = node.tier === 0 || node.nodeType === 'folder';
        const isFile = node.tier === 1 || node.nodeType === 'file';
        const m = entry.mergeProgress;
        const alpha = entry.childMergeAlpha;
        const p = entry.spawnP || 0;
        const isSpawned = entry.isSpawned;

        entry.sprite.x = entry.rx;
        entry.sprite.y = entry.ry;
        entry.sprite.scale.set(entry.currentScale);
        entry.sprite.alpha = alpha;
        entry.sprite.visible = isSpawned && alpha > 0.02;
        entry.sprite.eventMode = (!isSpawned || m > 0.45) ? 'none' : 'static';

        // Label positioning & LOD visibility
        const labelScale = baseTextZoomScale * (1.0 + ((entry.massSwell || 1) - 1) * 0.25);
        entry.label.scale.set(labelScale);
        entry.label.x = entry.rx;
        entry.label.y = entry.ry + entry.worldRadius + (5 * labelScale);

        // Zoom threshold visibility
        const showFolderText = isFolder && zoom >= folderZoom && m < 0.25;
        const showFileText = isFile && zoom >= fileZoom && m < 0.25;
        const showFuncText = !isFolder && !isFile && zoom >= funcZoom && m < 0.2;

        const inFrustum = (
          entry.rx >= visibleBounds.x - 200 &&
          entry.rx <= visibleBounds.x + visibleBounds.width + 200 &&
          entry.ry >= visibleBounds.y - 200 &&
          entry.ry <= visibleBounds.y + visibleBounds.height + 200
        );

        entry.label.visible = isSpawned && p > 0.85 && inFrustum && (showFolderText || showFileText || showFuncText) && alpha > 0.1;
        entry.label.alpha = Math.max(0, 1 - m * 4.5) * alpha;
      });
    };

    const handleGlobalPointerUp = () => {
      if (draggingNodeId) {
        draggingNodeId = null;
        if (viewportRef.current) {
          if (viewportRef.current.plugins) {
            viewportRef.current.plugins.resume('drag');
          }
          viewportRef.current.pause = false;
        }
      }
    };
    window.addEventListener('pointerup', handleGlobalPointerUp);

    renderLoop();

    return () => {
      window.removeEventListener('pointerup', handleGlobalPointerUp);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [
    lineScale,
    nodeScale,
    textScale,
    folderZoom,
    fileZoom,
    funcZoom,
    lod1,
    lod2,
    lod3,
    lod4,
    activeFilePath,
    hoveredNode
  ]);

  return (
    <div className="spatial-canvas-viewport" ref={containerRef}>
      {/* Floating Node Tooltip Overlay (Never resizes window or causes jitter) */}
      {hoveredNode && (
        <div className="floating-tooltip glass-panel px-3 py-2 rounded-lg font-mono text-[11px] shadow-2xl border border-blue-500/40 flex flex-col gap-1 max-w-[320px]">
          <div className="flex items-center gap-1.5 font-semibold text-white">
            <span
              className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
              style={{
                backgroundColor:
                  THEME.nodes[hoveredNode.nodeType] ||
                  (hoveredNode.tier === 0
                    ? THEME.nodes.folder
                    : hoveredNode.tier === 1
                    ? THEME.nodes.file
                    : THEME.nodes.function)
              }}
            />
            <span className="truncate">{hoveredNode.name}</span>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 uppercase shrink-0">
              {hoveredNode.nodeType}
            </span>
          </div>
          {hoveredNode.data?.filePath && (
            <div className="text-[10px] text-slate-400 truncate">
              {hoveredNode.data.filePath}
            </div>
          )}
          {hoveredNode.data?.loc !== undefined && (
            <div className="text-[10px] text-slate-500">
              {hoveredNode.data.loc} Lines of Code
            </div>
          )}
          <div className="text-[9px] text-cyan-400 mt-0.5 border-t border-slate-700/50 pt-1">
            Click node to jump directly in VS Code
          </div>
        </div>
      )}

      {/* Spatial Minimap */}
      {showMinimap && (
        <SpatialMinimap simDataRef={simDataRef} />
      )}
    </div>
  );
}
