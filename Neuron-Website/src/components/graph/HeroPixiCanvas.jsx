import { useEffect, useRef } from 'react';
import * as PIXI from 'pixi.js';
import { Viewport } from 'pixi-viewport';
import { polygonHull } from '../../utils/polygonHull';
import { IDE_VISUALS } from '../../utils/spatialCanvasRenderer';

const hexToNumber = (hex) => {
  if (typeof hex === 'number') return hex;
  if (!hex) return 0xffffff;
  const clean = String(hex).replace('#', '0x').trim();
  const parsed = parseInt(clean, 16);
  return Number.isNaN(parsed) ? 0xffffff : parsed;
};

const easeOutBack = (x) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

const easeInOutQuintic = (t) => {
  return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
};

const hashString01 = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
};

export default function HeroPixiCanvas({
  simDataRef,
  minimapCanvasRef,
  controlsRef,
  activeTheme,
  showLabels = true,
  selectedNodeId = null,
  hoveredNodeId = null,
  isCanvasFocused = false,
  onNodeSelect,
  onNodeHover,
  onNodeDoubleClick,
  onDragStart,
  onDragMove,
  onDragEnd,
  onZoomChange,
  onScrollWithoutFocus,
  onRendererReady
}) {
  const containerRef = useRef(null);
  const appRef = useRef(null);
  const viewportRef = useRef(null);
  const isVisibleRef = useRef(true);
  const cameraWarpRef = useRef(null);
  const userInteractedRef = useRef(false);

  const stateRef = useRef({
    activeTheme,
    showLabels,
    selectedNodeId,
    hoveredNodeId,
    isCanvasFocused,
    onNodeSelect,
    onNodeHover,
    onNodeDoubleClick,
    onDragStart,
    onDragMove,
    onDragEnd,
    onZoomChange,
    onScrollWithoutFocus,
    onRendererReady
  });

  useEffect(() => {
    stateRef.current = {
      activeTheme,
      showLabels,
      selectedNodeId,
      hoveredNodeId,
      isCanvasFocused,
      onNodeSelect,
      onNodeHover,
      onNodeDoubleClick,
      onDragStart,
      onDragMove,
      onDragEnd,
      onZoomChange,
      onScrollWithoutFocus,
      onRendererReady
    };
  }, [
    activeTheme,
    showLabels,
    selectedNodeId,
    hoveredNodeId,
    isCanvasFocused,
    onNodeSelect,
    onNodeHover,
    onNodeDoubleClick,
    onDragStart,
    onDragMove,
    onDragEnd,
    onZoomChange,
    onScrollWithoutFocus,
    onRendererReady
  ]);

  // Update renderer background immediately when theme switches
  useEffect(() => {
    if (appRef.current?.renderer && activeTheme?.background) {
      try {
        appRef.current.renderer.background.color = hexToNumber(activeTheme.background);
      } catch {
        // ignore if mid-destroy
      }
    }
  }, [activeTheme]);

  // Track viewport visibility to pause GPU ticks offscreen
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isVisibleRef.current = entry.isIntersecting;
          if (appRef.current?.ticker) {
            if (entry.isIntersecting) {
              appRef.current.ticker.start();
            } else {
              appRef.current.ticker.stop();
            }
          }
        });
      },
      { rootMargin: '120px 0px 120px 0px', threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!containerRef.current || !simDataRef?.current) return;

    let isMounted = true;
    let viewport = null;
    const spriteMap = new Map();
    let cleanupListeners = null;

    const initEngine = async () => {
      const el = containerRef.current;
      const initW = Math.max(1, Math.floor(el.clientWidth || 720));
      const initH = Math.max(1, Math.floor(el.clientHeight || 520));
      const initialBg = hexToNumber(stateRef.current.activeTheme?.background || IDE_VISUALS.background);
      const dpr = Math.min(2, window.devicePixelRatio || 1);

      let app = new PIXI.Application();
      let backendMode = 'WebGPU';

      try {
        await app.init({
          width: initW,
          height: initH,
          backgroundColor: initialBg,
          resolution: dpr,
          autoDensity: true,
          antialias: false,
          preference: 'webgpu'
        });
      } catch {
        try {
          app.destroy(true);
        } catch {
          // ignore cleanup
        }
        app = new PIXI.Application();
        backendMode = 'WebGL';
        await app.init({
          width: initW,
          height: initH,
          backgroundColor: initialBg,
          resolution: dpr,
          autoDensity: true,
          antialias: true,
          preference: 'webgl'
        });
      }

      if (!isMounted || !containerRef.current) {
        try {
          app.destroy(true);
        } catch {
          // ignore
        }
        return;
      }

      if (app.renderer?.type === PIXI.RendererType.WEBGL) {
        backendMode = 'WebGL2';
      }
      stateRef.current.onRendererReady?.(backendMode);

      app.canvas.style.display = 'block';
      app.canvas.style.touchAction = 'none';
      app.canvas.style.width = '100%';
      app.canvas.style.height = '100%';
      containerRef.current.appendChild(app.canvas);
      appRef.current = app;

      app.stage.eventMode = 'static';
      app.stage.hitArea = app.screen;

      const curW = Math.max(1, Math.floor(containerRef.current.clientWidth || initW));
      const curH = Math.max(1, Math.floor(containerRef.current.clientHeight || initH));
      if (curW !== initW || curH !== initH) {
        app.renderer.resize(curW, curH);
      }

      // 1. INFINITE CAMERA VIEWPORT (Scroll-safe: drag + pinch + decelerate; custom Ctrl/Focus wheel)
      viewport = new Viewport({
        screenWidth: app.screen.width,
        screenHeight: app.screen.height,
        worldWidth: 300000,
        worldHeight: 300000,
        events: app.renderer.events
      });
      viewport.eventMode = 'static';
      viewportRef.current = viewport;

      viewport.drag({ mouseButtons: 'left' }).pinch().decelerate();

      const computeFitCamera = () => {
        const nodes = simDataRef.current?.nodes || [];
        if (nodes.length === 0) return { x: 0, y: 0, zoom: 0.45 };
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        let count = 0;
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const nx = typeof n.rx === 'number' && !Number.isNaN(n.rx) ? n.rx : n.x;
          const ny = typeof n.ry === 'number' && !Number.isNaN(n.ry) ? n.ry : n.y;
          if (typeof nx !== 'number' || typeof ny !== 'number' || Number.isNaN(nx) || Number.isNaN(ny)) continue;
          const r = n.worldRadius || (n.nodeType === 'folder' ? 36 : n.nodeType === 'file' ? 18 : 10);
          if (nx - r < minX) minX = nx - r;
          if (nx + r > maxX) maxX = nx + r;
          if (ny - r < minY) minY = ny - r;
          if (ny + r > maxY) maxY = ny + r;
          count++;
        }
        if (count === 0) return { x: 0, y: 0, zoom: 0.45 };
        const padWorld = count < 12 ? 320 : 220;
        const spanX = Math.max(520, (maxX - minX) + padWorld);
        const spanY = Math.max(380, (maxY - minY) + padWorld);
        const vw = Math.max(240, app.screen?.width || 720);
        const vh = Math.max(200, app.screen?.height || 480);
        const fitZoom = Math.min(0.46, Math.max(0.24, Math.min(vw / spanX, vh / spanY)));
        return {
          x: (minX + maxX) * 0.5,
          y: (minY + maxY) * 0.5,
          zoom: fitZoom
        };
      };

      const initialFit = computeFitCamera();
      const initialZoom = initialFit.zoom;
      viewport.moveCenter(initialFit.x, initialFit.y);
      viewport.setZoom(initialZoom);
      viewport.update(0);
      app.stage.addChild(viewport);
      stateRef.current.onZoomChange?.(Math.round(initialZoom * 100));

      let hoveredInternalId = null;
      const clearHover = () => {
        if (hoveredInternalId) {
          hoveredInternalId = null;
          stateRef.current.onNodeHover?.(null);
        }
      };

      viewport.on('pointerdown', (e) => {
        if (e.button === 0 && (e.target === viewport || e.target === app.stage)) {
          clearHover();
          stateRef.current.onNodeSelect?.(null);
        }
        userInteractedRef.current = true;
      });
      viewport.on('drag-start', () => {
        userInteractedRef.current = true;
        clearHover();
      });

      const handleWheel = (e) => {
        const isZoomGesture = e.ctrlKey || e.metaKey || stateRef.current.isCanvasFocused;
        if (!isZoomGesture) {
          stateRef.current.onScrollWithoutFocus?.();
          return;
        }
        e.preventDefault();
        e.stopPropagation();

        const rect = app.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const worldBefore = viewport.toWorld(sx, sy);

        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        const nextZoom = Math.max(0.05, Math.min(3.5, viewport.scale.x * factor));

        userInteractedRef.current = true;
        viewport.setZoom(nextZoom, false);
        const worldAfter = viewport.toWorld(sx, sy);
        viewport.moveCenter(
          viewport.center.x + (worldBefore.x - worldAfter.x),
          viewport.center.y + (worldBefore.y - worldAfter.y)
        );
        viewport.update(0);
        clearHover();
        stateRef.current.onZoomChange?.(Math.round(nextZoom * 100));
      };

      const handleLeave = () => clearHover();
      app.canvas.addEventListener('wheel', handleWheel, { passive: false });
      app.canvas.addEventListener('pointerleave', handleLeave);
      app.canvas.addEventListener('mouseleave', handleLeave);

      cleanupListeners = () => {
        app.canvas?.removeEventListener('wheel', handleWheel);
        app.canvas?.removeEventListener('pointerleave', handleLeave);
        app.canvas?.removeEventListener('mouseleave', handleLeave);
      };

      // Expose camera controls to Hero IDE HUD
      if (controlsRef) {
        controlsRef.current = {
          zoomIn: () => {
            if (!viewport) return;
            userInteractedRef.current = true;
            const z = Math.min(3.5, viewport.scale.x * 1.25);
            viewport.setZoom(z, true);
            viewport.update(0);
            stateRef.current.onZoomChange?.(Math.round(z * 100));
          },
          zoomOut: () => {
            if (!viewport) return;
            userInteractedRef.current = true;
            const z = Math.max(0.05, viewport.scale.x * 0.78);
            viewport.setZoom(z, true);
            viewport.update(0);
            stateRef.current.onZoomChange?.(Math.round(z * 100));
          },
          resetView: () => {
            if (!viewport) return;
            userInteractedRef.current = false;
            const fit = computeFitCamera();
            cameraWarpRef.current = {
              startX: viewport.center.x,
              startY: viewport.center.y,
              startZoom: viewport.scale.x,
              targetX: fit.x,
              targetY: fit.y,
              targetZoom: fit.zoom,
              progress: 0
            };
          },
          warpToNode: (nodeId) => {
            if (!viewport) return;
            const nodes = simDataRef.current?.nodes || [];
            const target = nodes.find((n) => n.id === nodeId);
            if (!target || typeof target.x !== 'number') return;
            userInteractedRef.current = true;
            cameraWarpRef.current = {
              nodeId,
              startX: viewport.center.x,
              startY: viewport.center.y,
              startZoom: viewport.scale.x,
              targetX: target.x,
              targetY: target.y,
              targetZoom: 1.35,
              progress: 0
            };
          }
        };
      }

      // 2. LAYER PIPELINE (Exact Desktop IDE Z-Order + WebGPU BlurFilter 35)
      const nebulaLayer = new PIXI.Graphics();
      const edgeLayer = new PIXI.Graphics();
      const bridgePhotonLayer = new PIXI.Graphics();
      const overlayLayer = new PIXI.Graphics();
      const nodeLayer = new PIXI.Container();
      const labelLayer = new PIXI.Container();

      const blurFilter = new PIXI.BlurFilter();
      blurFilter.blur = IDE_VISUALS.nebula.blurRadius;
      nebulaLayer.filters = [blurFilter];

      viewport.addChild(nebulaLayer);
      viewport.addChild(edgeLayer);
      viewport.addChild(bridgePhotonLayer);
      viewport.addChild(overlayLayer);
      viewport.addChild(nodeLayer);
      viewport.addChild(labelLayer);

      // High-resolution circle texture (radius 256) so enlarged merged orbs remain razor-sharp
      const CIRCLE_TEX_RADIUS = 256;
      const circleGfx = new PIXI.Graphics().circle(0, 0, CIRCLE_TEX_RADIUS).fill(0xffffff);
      const circleTexture = app.renderer.generateTexture(circleGfx);

      let globalDraggingNodeId = null;
      let dragOriginPos = { x: 0, y: 0 };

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
        nodes.forEach((n) => nodeById.set(n.id, n));

        const parentMap = new Map();
        edges.forEach((e) => {
          if (e.type !== 'hierarchy') return;
          const srcId = typeof e.source === 'object' ? e.source.id : e.source;
          const tgtId = typeof e.target === 'object' ? e.target.id : e.target;
          if (srcId && tgtId && srcId !== tgtId && nodeById.has(srcId) && nodeById.has(tgtId)) {
            parentMap.set(tgtId, srcId);
          }
        });

        nodes.forEach((n) => {
          if (!parentMap.has(n.id) && n.parentId && nodeById.has(n.parentId)) {
            parentMap.set(n.id, n.parentId);
          }
        });

        const childCountMap = new Map();
        parentMap.forEach((pId) => {
          childCountMap.set(pId, (childCountMap.get(pId) || 0) + 1);
        });

        const topFolders = nodes.filter((n) => n.nodeType === 'folder' && !parentMap.has(n.id));
        let primaryRootId = null;
        if (topFolders.length > 0) {
          topFolders.sort((a, b) => (childCountMap.get(b.id) || 0) - (childCountMap.get(a.id) || 0));
          primaryRootId = topFolders[0].id;
        } else if (nodes.length > 0) {
          primaryRootId = nodes[0].id;
        }

        const folderDepthMap = new Map();
        let maxFolderDepth = 1;
        nodes.forEach((n) => {
          if (n.nodeType !== 'folder') return;
          let depth = 0;
          let curr = n.id;
          const seen = new Set([curr]);
          while (parentMap.has(curr)) {
            const next = parentMap.get(curr);
            if (seen.has(next)) {
              parentMap.delete(curr);
              break;
            }
            seen.add(next);
            depth++;
            curr = next;
          }
          folderDepthMap.set(n.id, depth);
          if (depth > maxFolderDepth) maxFolderDepth = depth;
        });

        const rootLevelFileSet = new Set();
        if (primaryRootId) {
          nodes.forEach((n) => {
            if (n.id === primaryRootId || parentMap.has(n.id)) return;
            if (n.nodeType === 'file') {
              parentMap.set(n.id, primaryRootId);
              rootLevelFileSet.add(n.id);
            } else {
              parentMap.set(n.id, primaryRootId);
            }
          });
        }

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
        nodes.forEach((n) => {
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
            if (!visited.has(kids[i])) {
              visited.add(kids[i]);
              queue.push(kids[i]);
            }
          }
        }
        nodes.forEach((n) => {
          if (!visited.has(n.id)) {
            visited.add(n.id);
            topDownOrder.push(n.id);
          }
        });

        const bottomUpOrder = [...topDownOrder].reverse();

        const nodeMetaMap = new Map();
        nodes.forEach((n) => {
          if (n.id === primaryRootId || !parentMap.has(n.id)) {
            nodeMetaMap.set(n.id, { role: 'primaryRoot', stagger: 0, depthOffset: 0 });
            return;
          }
          const h = hashString01(n.id);
          const stagger = (h - 0.5) * 0.035;
          if (n.nodeType === 'function') {
            nodeMetaMap.set(n.id, { role: 'function', stagger, depthOffset: 0 });
          } else if (n.nodeType === 'file') {
            nodeMetaMap.set(n.id, {
              role: rootLevelFileSet.has(n.id) && topFolders.length > 0 ? 'rootFile' : 'file',
              stagger,
              depthOffset: 0
            });
          } else {
            const d = folderDepthMap.get(n.id) ?? 0;
            const depthOffset = d >= 1 && maxFolderDepth > 1 ? ((d - 1) / (maxFolderDepth - 1)) * 0.22 : 0;
            nodeMetaMap.set(n.id, { role: d >= 1 ? 'subfolder' : 'topFolder', stagger, depthOffset });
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
        const isFolder = node.nodeType === 'folder';
        const isFile = node.nodeType === 'file';

        let baseSize = 10;
        if (isFolder) baseSize = 36;
        if (isFile) baseSize = 18;
        const targetScale = baseSize / CIRCLE_TEX_RADIUS;

        let color = hexToNumber(IDE_VISUALS.nodes.function);
        if (isFolder) color = hexToNumber(IDE_VISUALS.nodes.folder);
        if (isFile) color = hexToNumber(IDE_VISUALS.nodes.file);
        if (node.risk === 'high') color = hexToNumber(IDE_VISUALS.nodes.riskHigh);
        else if (node.risk === 'medium') color = hexToNumber(IDE_VISUALS.nodes.riskMedium);

        const sprite = new PIXI.Sprite(circleTexture);
        sprite.anchor.set(0.5);
        sprite.scale.set(node.spawnProgress > 0 ? targetScale : 0);
        sprite.tint = color;
        sprite.eventMode = 'static';
        sprite.cursor = 'pointer';

        let lastClickTime = 0;

        sprite.on('pointerdown', (e) => {
          if (e.button !== 0) return;
          e.stopPropagation();
          globalDraggingNodeId = node.id;
          dragOriginPos = { x: node.x || 0, y: node.y || 0 };
          viewport.pause = true;
          userInteractedRef.current = true;

          const pos = viewport.toLocal(e.global);
          stateRef.current.onDragStart?.(node.id, pos.x, pos.y);
          hoveredInternalId = node.id;
          stateRef.current.onNodeHover?.(node);

          const now = Date.now();
          if (now - lastClickTime < 400) {
            stateRef.current.onNodeDoubleClick?.(node);
            lastClickTime = 0;
          } else {
            lastClickTime = now;
          }
        });

        sprite.on('globalpointermove', (e) => {
          if (globalDraggingNodeId === node.id) {
            const pos = viewport.toLocal(e.global);
            stateRef.current.onDragMove?.(node.id, pos.x, pos.y);
          }
        });

        const stopDrag = () => {
          if (globalDraggingNodeId === node.id) {
            const draggedId = node.id;
            globalDraggingNodeId = null;
            viewport.pause = false;
            stateRef.current.onDragEnd?.(draggedId);

            const dx = (node.x || 0) - dragOriginPos.x;
            const dy = (node.y || 0) - dragOriginPos.y;
            if (Math.hypot(dx, dy) < 5) {
              stateRef.current.onNodeSelect?.(node);
            }
          }
        };

        sprite.on('pointerup', stopDrag);
        sprite.on('pointerupoutside', stopDrag);

        sprite.on('pointerover', () => {
          if (!globalDraggingNodeId) {
            hoveredInternalId = node.id;
            stateRef.current.onNodeHover?.(node);
          }
        });

        sprite.on('pointerout', () => {
          if (globalDraggingNodeId !== node.id) {
            if (hoveredInternalId === node.id) hoveredInternalId = null;
            stateRef.current.onNodeHover?.(null);
          }
        });

        const label = new PIXI.Text({
          text: node.label || node.id,
          resolution: Math.max(2, Math.min(4, (window.devicePixelRatio || 1) * 2.5)),
          style: {
            fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: isFolder ? 15 : isFile ? 12 : 10.5,
            fill: isFolder ? 0xe2e8f0 : isFile ? 0xcbd5e1 : 0x94a3b8,
            fontWeight: isFolder ? 'bold' : isFile ? '600' : 'normal'
          }
        });
        label.anchor.set(0.5, 0);
        label.alpha = 0;
        label.eventMode = 'none';

        nodeLayer.addChild(sprite);
        labelLayer.addChild(label);

        const hVal = hashString01(node.id);
        const swirlFactor = (hVal >= 0.5 ? 1 : -1) * (0.08 + (hVal % 0.06));
        const intrinsicMass = isFolder ? 3.2 : isFile ? 2.0 : 1.0;
        const initX = typeof node.x === 'number' && !Number.isNaN(node.x) ? node.x : 0;
        const initY = typeof node.y === 'number' && !Number.isNaN(node.y) ? node.y : 0;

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
          spawnP: 0,
          rx: initX,
          ry: initY,
          swirlFactor,
          intrinsicMass
        });
      };

      const initialNodes = simDataRef.current.nodes || [];
      const initialEdges = simDataRef.current.edges || [];
      initialNodes.forEach(createNodeSprite);
      rebuildHierarchyTopology(initialNodes, initialEdges);

      let frameCount = 0;
      const frameMassAccum = new Map();
      const framePulseAccum = new Map();
      const drawnConduits = new Set();
      let cachedNebulaHulls = [];
      let lastReportedZoom = Math.round(initialZoom * 100);

      app.ticker.add(() => {
        frameCount++;

        if (viewport.screenWidth !== app.screen.width || viewport.screenHeight !== app.screen.height) {
          const prevC = viewport.center;
          viewport.resize(app.screen.width, app.screen.height, 300000, 300000);
          if (prevC && !Number.isNaN(prevC.x) && !Number.isNaN(prevC.y)) {
            viewport.moveCenter(prevC.x, prevC.y);
          }
          viewport.update(0);
        }

        const zoom = viewport.scale.x;
        const zoomPct = Math.round(zoom * 100);
        if (zoomPct !== lastReportedZoom) {
          lastReportedZoom = zoomPct;
          stateRef.current.onZoomChange?.(zoomPct);
        }

        const allowLabels = stateRef.current.showLabels;
        const isDarkTheme = stateRef.current.activeTheme?.isDark !== false;
        const visibleBounds = viewport.getVisibleBounds();

        const currentGraphNodes = simDataRef.current.nodes || [];
        const currentGraphEdges = simDataRef.current.edges || [];

        // Camera warp flight animation or smooth auto-fit framing until user interacts
        if (cameraWarpRef.current) {
          const w = cameraWarpRef.current;
          w.progress += 0.036;
          const t = Math.min(1, w.progress);
          const ease = easeInOutQuintic(t);
          viewport.moveCenter(
            w.startX + (w.targetX - w.startX) * ease,
            w.startY + (w.targetY - w.startY) * ease
          );
          viewport.setZoom(w.startZoom + (w.targetZoom - w.startZoom) * ease);
          viewport.update(0);
          if (t >= 1) {
            cameraWarpRef.current = null;
          }
        } else if (!userInteractedRef.current && !globalDraggingNodeId && currentGraphNodes.length > 0) {
          const fit = computeFitCamera();
          const curCx = viewport.center.x;
          const curCy = viewport.center.y;
          const curZ = viewport.scale.x;
          if (
            Math.abs(fit.x - curCx) > 1.5 ||
            Math.abs(fit.y - curCy) > 1.5 ||
            Math.abs(fit.zoom - curZ) > 0.002
          ) {
            viewport.moveCenter(
              curCx + (fit.x - curCx) * 0.085,
              curCy + (fit.y - curCy) * 0.085
            );
            viewport.setZoom(curZ + (fit.zoom - curZ) * 0.085);
            viewport.update(0);
          }
        }

        // Reconcile newly emitted nodes/edges from BFS spawner
        if (frameCount % 3 === 0 || spriteMap.size !== currentGraphNodes.length) {
          const currentIdSet = new Set(currentGraphNodes.map((n) => n.id));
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

          currentGraphNodes.forEach((n) => {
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

        // 4-Stage Procedural Hierarchical Merging & Division Engine (Exact Desktop IDE LOD 1-4)
        const { parentMap, nodeMetaMap, topDownOrder, bottomUpOrder } = hierarchyCache;
        const lod1Zoom = 0.35;
        const lod2Zoom = 0.07;
        const lod3Zoom = 0.03;
        const lod4Zoom = 0.001;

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
            if (meta.role === 'function') threshold = lod1Zoom * (1 + meta.stagger);
            else if (meta.role === 'file') threshold = lod2Zoom * (1 + meta.stagger);
            else if (meta.role === 'subfolder' || meta.role === 'rootFile') threshold = lod3Zoom * (1 + meta.depthOffset + meta.stagger);
            else if (meta.role === 'topFolder') threshold = lod4Zoom * (1 + meta.stagger * 0.5);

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
            const ease = Math.sin(prevM * Math.PI) * 0.8 + 0.2;
            const step = Math.sign(diff) * Math.max(0.02, 0.06 * ease);
            obj.mergeProgress = Math.abs(step) >= Math.abs(diff) ? targetMerge : prevM + step;
          } else {
            obj.mergeProgress = targetMerge;
          }

          frameMassAccum.set(id, 0);
          framePulseAccum.set(id, 0);
        }

        for (let i = 0; i < bottomUpOrder.length; i++) {
          const id = bottomUpOrder[i];
          const obj = spriteMap.get(id);
          if (!obj) continue;

          const node = obj.node;
          if (node.isSpawned && (node.spawnProgress || 0) < 1) {
            node.spawnProgress = Math.min(1, (node.spawnProgress || 0) + 0.042);
          }
          const p = Math.max(0, Math.min(1, node.spawnProgress || 0));
          const bounceMultiplier = p > 0 ? easeOutBack(p) : 0;

          const targetMass = frameMassAccum.get(id) || 0;
          const massDiff = targetMass - obj.absorbedMass;
          obj.absorbedMass = Math.abs(massDiff) > 0.005 ? obj.absorbedMass + massDiff * 0.32 : targetMass;

          const targetPulse = framePulseAccum.get(id) || 0;
          obj.activityPulse += (targetPulse - obj.activityPulse) * 0.26;

          const m = obj.mergeProgress;
          const pId = parentMap.get(id);
          if (pId && frameMassAccum.has(pId)) {
            if (m > 0.001) {
              const transferWeight = m * m;
              frameMassAccum.set(pId, (frameMassAccum.get(pId) || 0) + transferWeight * (obj.intrinsicMass + targetMass));
              const boundaryActivity = Math.sin(Math.max(0, Math.min(1, (m - 0.25) / 0.70)) * Math.PI);
              if (boundaryActivity > 0.05) {
                framePulseAccum.set(pId, Math.max(framePulseAccum.get(pId) || 0, boundaryActivity));
              }
            } else if (targetMass > 0.01) {
              frameMassAccum.set(pId, (frameMassAccum.get(pId) || 0) + targetMass * 0.35);
            }
          }

          const massSwell = 1.0 + Math.min(3.6, Math.pow(Math.max(0, obj.absorbedMass), 0.52) * 0.42);
          const pulseSwell = 1.0 + obj.activityPulse * 0.12;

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

          const currentScale = obj.targetScale * Math.max(0, bounceMultiplier) * massSwell * pulseSwell * childMergeScale;
          obj.massSwell = massSwell;
          obj.currentScale = currentScale;
          obj.worldRadius = CIRCLE_TEX_RADIUS * currentScale;
          obj.childMergeAlpha = childMergeAlpha;
          obj.spawnP = p;

          node.worldRadius = obj.worldRadius;
          node.repulseStrength = 1.5;
        }

        for (let i = 0; i < topDownOrder.length; i++) {
          const id = topDownOrder[i];
          const obj = spriteMap.get(id);
          if (!obj) continue;

          const node = obj.node;
          const homeX = typeof node.x === 'number' && !Number.isNaN(node.x) ? node.x : 0;
          const homeY = typeof node.y === 'number' && !Number.isNaN(node.y) ? node.y : 0;

          const pId = parentMap.get(id);
          const parentObj = pId ? spriteMap.get(pId) : null;
          const m = obj.mergeProgress;

          if (parentObj && m > 0.0005 && globalDraggingNodeId !== id) {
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

        // Dynamic zoom scaling factors (identical to frontend/src/components/canvas/PixiSpatialEngine.jsx)
        const zoomLineRatio = 0.45 / Math.max(0.015, zoom);
        const dynamicZoomLineScale = zoom < 0.45 ? Math.pow(zoomLineRatio, 0.68) : Math.pow(zoomLineRatio, 0.42);
        const edgeZoomBoost = 2.5 * dynamicZoomLineScale;
        const zoomAlphaBoost = zoom < 0.45 ? Math.min(1.45, Math.pow(zoomLineRatio, 0.22)) : 1.0;

        const zoomTextRatio = 0.70 / Math.max(0.02, zoom);
        const baseTextZoomScale = zoom < 0.70 ? Math.pow(zoomTextRatio, 0.66) : Math.pow(zoomTextRatio, 0.48);

        // Hover / Selection Ray Tracing
        const focusId = stateRef.current.hoveredNodeId || stateRef.current.selectedNodeId;
        const focusedNodeIds = new Set();
        const focusedEdgeIds = new Set();
        if (focusId) {
          focusedNodeIds.add(focusId);
          currentGraphEdges.forEach((e) => {
            const sId = typeof e.source === 'object' ? e.source.id : e.source;
            const tId = typeof e.target === 'object' ? e.target.id : e.target;
            if (sId === focusId) {
              focusedNodeIds.add(tId);
              focusedEdgeIds.add(e.id);
            } else if (tId === focusId) {
              focusedNodeIds.add(sId);
              focusedEdgeIds.add(e.id);
            }
          });
        }

        // Overlays: Clean Selection Reticle ONLY when explicitly selected (NO pulsing animations on orbs)
        overlayLayer.clear();
        currentGraphNodes.forEach((n) => {
          const obj = spriteMap.get(n.id);
          if (!obj || obj.mergeProgress > 0.75 || (n.spawnProgress || 0) < 0.8) return;
          const isSelected = stateRef.current.selectedNodeId === n.id;

          if (isSelected) {
            const ox = Math.round(obj.rx);
            const oy = Math.round(obj.ry);
            const innerR = obj.worldRadius + 3.5 * edgeZoomBoost;
            overlayLayer.circle(ox, oy, innerR);
            overlayLayer.stroke({ width: 1.8 * edgeZoomBoost, color: 0x38bdf8, alpha: 0.95 });

            const auraR = innerR + 4.5;
            overlayLayer.circle(ox, oy, auraR);
            overlayLayer.stroke({ width: 1.0 * edgeZoomBoost, color: 0x0284c7, alpha: 0.35 });
            overlayLayer.fill({ color: 0x0284c7, alpha: 0.08 });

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
            overlayLayer.stroke({ width: 1.2 * edgeZoomBoost, color: 0x38bdf8, alpha: 0.85 });
          }
        });

        // LOUVAIN COMMUNITY NEBULAE (12-point Halo Sampling + B-Spline Convex Hull + BlurFilter 35)
        nebulaLayer.clear();
        let drewAnyNebula = false;
        if (zoom <= 1.65) {
          const closeUpFade = zoom > 1.15 ? Math.max(0, 1 - (zoom - 1.15) / 0.50) : 1.0;
          const nebulaZoomScale = Math.pow(0.45 / Math.max(0.02, zoom), 0.25);
          const nebulaColors = IDE_VISUALS.nebula.colors;

          if (frameCount % 3 === 0 || cachedNebulaHulls.length === 0) {
            cachedNebulaHulls = [];
            const groups = {};
            const groupWeights = {};

            currentGraphNodes.forEach((n) => {
              const comm = n.community;
              const obj = spriteMap.get(n.id);
              if (comm === undefined || comm === null || !obj || (n.spawnProgress || 0) <= 0.3) return;

              const m = obj.mergeProgress;
              const pId = parentMap.get(n.id);
              const pObj = pId ? spriteMap.get(pId) : null;
              const sameCommParent = pObj && pObj.node?.community === comm;

              if (sameCommParent && m > 0.94) return;
              const memberWeight = (!sameCommParent && pObj) ? Math.max(0, 1 - m * 1.15) : (1 - m * 0.4);
              if (memberWeight <= 0.04) return;

              if (!groups[comm]) {
                groups[comm] = [];
                groupWeights[comm] = 0;
              }
              groups[comm].push({ obj, m, memberWeight });
              if (memberWeight > groupWeights[comm]) groupWeights[comm] = memberWeight;
            });

            const baseNebulaPad = IDE_VISUALS.nebula.padding * 0.55 * nebulaZoomScale;
            const NEBULA_ANGLES = 12;

            Object.entries(groups).forEach(([commId, entries]) => {
              if (entries.length === 0) return;
              const isCommFocused = !focusId || entries.some(({ obj: o }) => focusedNodeIds.has(o.node.id));
              const rayFade = isCommFocused ? 1.0 : 0.22;
              const commAlphaWeight = Math.min(1, groupWeights[commId] || 0) * closeUpFade * rayFade;
              if (commAlphaWeight <= 0.02) return;

              const pts = [];
              for (let i = 0; i < entries.length; i++) {
                const { obj: o, m, memberWeight } = entries[i];
                const padRadius = (o.worldRadius * 1.35 + baseNebulaPad * (1 - m * 0.70)) * Math.max(0.25, memberWeight);
                for (let a = 0; a < NEBULA_ANGLES; a++) {
                  const theta = (a * Math.PI * 2) / NEBULA_ANGLES;
                  pts.push([o.rx + Math.cos(theta) * padRadius, o.ry + Math.sin(theta) * padRadius]);
                }
              }

              const hull = pts.length >= 3 ? polygonHull(pts) : null;
              if (hull && hull.length >= 3) {
                const colorObj = nebulaColors[parseInt(commId, 10) % nebulaColors.length];
                const themeBoost = isDarkTheme ? 1.0 : 1.35;
                cachedNebulaHulls.push({
                  hull,
                  colorObj,
                  fillAlpha: IDE_VISUALS.nebula.fillOpacity * commAlphaWeight * themeBoost,
                  strokeAlpha: IDE_VISUALS.nebula.strokeOpacity * commAlphaWeight * themeBoost,
                  strokeWidth: Math.max(12, 34 * nebulaZoomScale)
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

        // EDGES & CROSS-STACK LASER BRIDGES
        edgeLayer.clear();
        bridgePhotonLayer.clear();
        drawnConduits.clear();

        const getEffectiveMass = (obj) => {
          if (!obj) return 0;
          let mass = obj.absorbedMass || 0;
          let currId = obj.node?.id;
          while (currId && parentMap.has(currId)) {
            const pId = parentMap.get(currId);
            const pObj = spriteMap.get(pId);
            if (pObj && (pObj.absorbedMass || 0) > mass) mass = pObj.absorbedMass || 0;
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

        currentGraphEdges.forEach((edge) => {
          const srcId = typeof edge.source === 'object' ? edge.source.id : edge.source;
          const tgtId = typeof edge.target === 'object' ? edge.target.id : edge.target;
          const srcObj = spriteMap.get(srcId);
          const tgtObj = spriteMap.get(tgtId);
          if (!srcObj || !tgtObj) return;

          const sx = srcObj.rx;
          const sy = srcObj.ry;
          const tx = tgtObj.rx;
          const ty = tgtObj.ry;
          if (Number.isNaN(sx) || Number.isNaN(sy) || Number.isNaN(tx) || Number.isNaN(ty)) return;

          const edgeLen = Math.hypot(tx - sx, ty - sy);
          if (edgeLen < 2.5) return;

          const srcSpawn = srcObj.node.spawnProgress ?? 1;
          const tgtSpawn = tgtObj.node.spawnProgress ?? 1;
          const edgeSpawnAlpha = Math.min(srcSpawn, tgtSpawn);
          if (edgeSpawnAlpha < 0.05) return;

          const isCall = edge.type === 'call';
          const isBridge = edge.type === 'network_bridge';
          const isHierarchy = edge.type === 'hierarchy' || !edge.type;

          const mergeEdgeFade = isHierarchy
            ? Math.max(0, 1 - Math.max(srcObj.mergeProgress || 0, tgtObj.mergeProgress || 0) * 1.65)
            : Math.min(1, edgeLen / Math.max(18, (srcObj.worldRadius + tgtObj.worldRadius) * 0.6));
          if (mergeEdgeFade < 0.02) return;

          const isHighlighted = Boolean(focusId && focusedEdgeIds.has(edge.id));
          const isDimmed = Boolean(focusId && !isHighlighted);

          const qx1 = Math.round(sx * 0.25);
          const qy1 = Math.round(sy * 0.25);
          const qx2 = Math.round(tx * 0.25);
          const qy2 = Math.round(ty * 0.25);
          const pairKey = (qx1 < qx2 || (qx1 === qx2 && qy1 <= qy2))
            ? `${edge.type || 'hierarchy'}:${qx1},${qy1}-${qx2},${qy2}`
            : `${edge.type || 'hierarchy'}:${qx2},${qy2}-${qx1},${qy1}`;

          if (!isHighlighted && !isBridge) {
            if (drawnConduits.has(pairKey)) return;
            drawnConduits.add(pairKey);
          }

          const bundleCount = conduitBundleCounts.get(pairKey) || 1;
          const bundleBoost = bundleCount > 1 ? 1.0 + Math.min(1.25, Math.log2(bundleCount) * 0.35) : 1.0;
          const combinedMass = getEffectiveMass(srcObj) + getEffectiveMass(tgtObj);
          const massConduitBoost = 1.0 + Math.min(0.75, Math.pow(Math.max(0, combinedMass), 0.38) * 0.14);

          const baseLineWidth = 1.0;
          const bridgeHex = stateRef.current.activeTheme?.laserBridge || IDE_VISUALS.edges.bridge;
          let edgeColor = hexToNumber(isCall ? IDE_VISUALS.edges.call : isBridge ? bridgeHex : IDE_VISUALS.edges.hierarchy);
          let edgeAlpha = Math.min(0.92, IDE_VISUALS.edges.opacityNormal * zoomAlphaBoost) * edgeSpawnAlpha * mergeEdgeFade;
          let edgeWidth = Math.max(0.35 / Math.max(0.01, zoom), baseLineWidth * edgeZoomBoost * massConduitBoost * bundleBoost);

          if (isHighlighted) {
            edgeColor = hexToNumber(isCall ? IDE_VISUALS.edges.callGlow : isBridge ? '#00ffff' : IDE_VISUALS.edges.hierarchyGlow);
            edgeAlpha = 1.0 * mergeEdgeFade;
            edgeWidth = Math.max(0.55 / Math.max(0.01, zoom), 1.0 * edgeZoomBoost * massConduitBoost * bundleBoost);
          } else if (isDimmed) {
            edgeAlpha = IDE_VISUALS.edges.opacityDimmed * edgeSpawnAlpha * mergeEdgeFade;
          }

          edgeLayer.moveTo(Math.round(sx), Math.round(sy));
          edgeLayer.lineTo(Math.round(tx), Math.round(ty));
          edgeLayer.stroke({ width: edgeWidth, color: edgeColor, alpha: edgeAlpha });

          if (isBridge && edgeSpawnAlpha > 0.4 && mergeEdgeFade > 0.2 && !isDimmed) {
            const bridgeGlowWidth = 4.0 * edgeZoomBoost * massConduitBoost * bundleBoost;
            edgeLayer.moveTo(Math.round(sx), Math.round(sy));
            edgeLayer.lineTo(Math.round(tx), Math.round(ty));
            edgeLayer.stroke({ width: bridgeGlowWidth, color: hexToNumber(bridgeHex), alpha: 0.18 * edgeSpawnAlpha * mergeEdgeFade });

            for (let pIdx = 0; pIdx < 2; pIdx++) {
              const photonT = ((frameCount * 0.018) + pIdx * 0.5) % 1.0;
              const px = sx + (tx - sx) * photonT;
              const py = sy + (ty - sy) * photonT;

              bridgePhotonLayer.circle(Math.round(px), Math.round(py), 1.5 * edgeZoomBoost * massConduitBoost);
              bridgePhotonLayer.fill({ color: 0xffffff, alpha: 0.95 * mergeEdgeFade });
              bridgePhotonLayer.circle(Math.round(px), Math.round(py), 3.0 * edgeZoomBoost * massConduitBoost);
              bridgePhotonLayer.fill({ color: hexToNumber(bridgeHex), alpha: 0.35 * mergeEdgeFade });
            }
          }
        });

        // ORBS & LABELS (Exact thresholds: folder 0.05, file 0.25, function 1.2)
        labelLayer.visible = allowLabels;
        const folderLabelZoom = 0.05;
        const fileLabelZoom = 0.25;
        const funcLabelZoom = 1.2;

        currentGraphNodes.forEach((node) => {
          const obj = spriteMap.get(node.id);
          if (!obj || typeof node.x !== 'number' || Number.isNaN(node.x)) return;

          const isFolder = node.nodeType === 'folder';
          const isFile = node.nodeType === 'file';
          const m = obj.mergeProgress;
          const p = obj.spawnP;
          const finalX = Math.round(obj.rx);
          const finalY = Math.round(obj.ry);

          obj.sprite.x = finalX;
          obj.sprite.y = finalY;
          obj.sprite.scale.set(obj.currentScale);
          obj.sprite.visible = p > 0.01 && obj.childMergeAlpha > 0.01;
          obj.sprite.eventMode = m > 0.45 ? 'none' : 'static';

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
          obj.label.y = finalY + obj.worldRadius + 5 * nodeLabelScale;

          const folderZoomAlpha = Math.max(0, Math.min(1, (zoom - folderLabelZoom * 0.85) / Math.max(0.02, folderLabelZoom * 0.25)));
          const fileZoomAlpha = Math.max(0, Math.min(1, (zoom - fileLabelZoom * 0.85) / Math.max(0.02, fileLabelZoom * 0.25)));
          const funcZoomAlpha = Math.max(0, Math.min(1, (zoom - funcLabelZoom * 0.85) / Math.max(0.02, funcLabelZoom * 0.25)));

          const showFolderText = isFolder && folderZoomAlpha > 0.01 && m < 0.22;
          const showFileText = isFile && fileZoomAlpha > 0.01 && m < 0.22;
          const showFuncText = !isFolder && !isFile && funcZoomAlpha > 0.01 && m < 0.16;

          const isSelected = stateRef.current.selectedNodeId === node.id;
          const isHoveredHighlight = Boolean(focusId && focusedNodeIds.has(node.id));
          const isDimmedByRay = Boolean(focusId && !isHoveredHighlight && !isSelected);

          obj.label.visible = allowLabels && inFrustum && (showFolderText || showFileText || showFuncText || isSelected || isHoveredHighlight) && p > 0.78;
          obj.label.style.fill = isDarkTheme
            ? (isHoveredHighlight || isSelected ? 0xffffff : isFolder ? 0xe2e8f0 : isFile ? 0xcbd5e1 : 0x94a3b8)
            : (isHoveredHighlight || isSelected ? 0x0f172a : isFolder ? 0x1e293b : isFile ? 0x334155 : 0x475569);

          const baseAlpha = isSelected || isHoveredHighlight ? 1.0 : (isDimmedByRay ? 0.06 : 1.0);
          const nodeZoomAlpha = isFolder ? folderZoomAlpha : isFile ? fileZoomAlpha : funcZoomAlpha;
          const labelMergeAlpha = (isSelected || isHoveredHighlight) ? 1.0 : (Math.max(0, 1 - m * 4.8) * nodeZoomAlpha);
          obj.sprite.alpha = baseAlpha * obj.childMergeAlpha;
          obj.label.alpha = baseAlpha * labelMergeAlpha;

          if (isSelected) obj.sprite.tint = 0x67e8f9;
          else if (stateRef.current.hoveredNodeId === node.id) obj.sprite.tint = 0x60a5fa;
          else obj.sprite.tint = obj.color;
        });

        // REAL-TIME 60 FPS SPATIAL MINIMAP SYNC (Matches SpatialMinimap.jsx)
        const mmCanvas = minimapCanvasRef?.current;
        if (mmCanvas && currentGraphNodes.length > 0) {
          const mCtx = mmCanvas.getContext('2d');
          if (mCtx) {
            const mmW = 136;
            const mmH = 84;
            const padPx = 8;
            const mDpr = window.devicePixelRatio || 1;
            const targetW = Math.floor(mmW * mDpr);
            const targetH = Math.floor(mmH * mDpr);
            if (mmCanvas.width !== targetW || mmCanvas.height !== targetH) {
              mmCanvas.width = targetW;
              mmCanvas.height = targetH;
            }
            mCtx.save();
            mCtx.scale(mDpr, mDpr);
            mCtx.clearRect(0, 0, mmW, mmH);

            let minX = Infinity;
            let maxX = -Infinity;
            let minY = Infinity;
            let maxY = -Infinity;
            for (let i = 0; i < currentGraphNodes.length; i++) {
              const n = currentGraphNodes[i];
              const nx = typeof n.rx === 'number' ? n.rx : (n.x || 0);
              const ny = typeof n.ry === 'number' ? n.ry : (n.y || 0);
              if (nx < minX) minX = nx;
              if (nx > maxX) maxX = nx;
              if (ny < minY) minY = ny;
              if (ny > maxY) maxY = ny;
            }
            const worldPad = 50;
            minX -= worldPad;
            maxX += worldPad;
            minY -= worldPad;
            maxY += worldPad;
            const spanX = Math.max(maxX - minX, 1);
            const spanY = Math.max(maxY - minY, 1);
            const drawW = mmW - padPx * 2;
            const drawH = mmH - padPx * 2;
            const scale = Math.min(drawW / spanX, drawH / spanY);
            const offsetX = padPx + (drawW - spanX * scale) * 0.5;
            const offsetY = padPx + (drawH - spanY * scale) * 0.5;

            for (let i = 0; i < currentGraphNodes.length; i++) {
              const n = currentGraphNodes[i];
              if ((n.mergeProgress || 0) > 0.92) continue;
              const nx = typeof n.rx === 'number' ? n.rx : (n.x || 0);
              const ny = typeof n.ry === 'number' ? n.ry : (n.y || 0);
              const cx = offsetX + (nx - minX) * scale;
              const cy = offsetY + (ny - minY) * scale;

              let r = n.nodeType === 'folder' ? 1.55 : n.nodeType === 'file' ? 1.05 : 0.75;
              if (n.absorbedMass > 0) {
                r *= 1 + Math.min(1.15, Math.pow(n.absorbedMass, 0.4) * 0.14);
              }
              let col = n.nodeType === 'folder' ? '#e4ef61' : n.nodeType === 'file' ? '#3b82f6' : '#8b5cf6';
              if (n.risk === 'high') col = '#ef4444';
              else if (n.risk === 'medium') col = '#f59e0b';

              mCtx.beginPath();
              mCtx.arc(cx, cy, r, 0, Math.PI * 2);
              mCtx.fillStyle = col;
              mCtx.fill();
            }
            mCtx.restore();
          }
        }
      });
    };

    initEngine();

    const resizeObserver = new ResizeObserver((entries) => {
      if (!containerRef.current || !appRef.current?.renderer) return;
      const entry = entries?.[0];
      const w = Math.max(1, Math.floor(entry?.contentRect?.width ?? containerRef.current.clientWidth));
      const h = Math.max(1, Math.floor(entry?.contentRect?.height ?? containerRef.current.clientHeight));
      if (appRef.current.screen.width === w && appRef.current.screen.height === h) return;

      const vp = viewportRef.current;
      const prevCenter = vp ? { x: vp.center.x, y: vp.center.y } : null;
      appRef.current.renderer.resize(w, h);
      if (appRef.current.stage) {
        appRef.current.stage.hitArea = appRef.current.screen;
      }
      if (vp) {
        vp.resize(w, h, 300000, 300000);
        if (prevCenter && !Number.isNaN(prevCenter.x) && !Number.isNaN(prevCenter.y)) {
          vp.moveCenter(prevCenter.x, prevCenter.y);
        }
        vp.update(0);
      }
      try {
        appRef.current.render();
      } catch {
        // ignore mid-init
      }
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      isMounted = false;
      cleanupListeners?.();
      resizeObserver.disconnect();
      if (appRef.current) {
        try {
          appRef.current.destroy(true, { children: true });
        } catch {
          // ignore
        }
        appRef.current = null;
      }
      viewportRef.current = null;
    };
  }, [simDataRef, minimapCanvasRef, controlsRef]);

  return (
    <div
      ref={containerRef}
      onContextMenu={(e) => e.preventDefault()}
      className="w-full h-full absolute inset-0 outline-none overflow-hidden"
    />
  );
}
