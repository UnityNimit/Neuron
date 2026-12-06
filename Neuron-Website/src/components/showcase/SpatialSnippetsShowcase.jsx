import { useState, useEffect, useRef } from 'react';
import { ShieldAlert, Trash2, Play, Terminal } from 'lucide-react';
import { ScrollWriteHeading } from '../ScrollReveal';
import {
  IDE_VISUALS,
  computeWorldFitCamera,
  drawBlurredNebulae,
  drawIdeEdge,
  drawIdeOrb,
  hexToRgba
} from '../../utils/spatialCanvasRenderer';
import {
  IDE_PHYSICS_CONFIG,
  createIdePhysicsSimulation,
  getIdeBaseWorldRadius
} from '../../utils/spatialPhysicsEngine';

const COMMUNITY_COLORS = [
  IDE_VISUALS.nebula.colors[0].fill,
  IDE_VISUALS.nebula.colors[1].fill,
  IDE_VISUALS.nebula.colors[2].fill,
  IDE_VISUALS.nebula.colors[3].fill,
  IDE_VISUALS.nebula.colors[4].fill,
  IDE_VISUALS.nebula.colors[5].fill
];

function buildWorldNodes(specs) {
  return specs.map((n, idx) => {
    const nodeType = n.nodeType || 'file';
    const worldRadius = getIdeBaseWorldRadius(nodeType);
    const angle = idx * 0.92;
    const dist = n.community != null ? 90 + (n.community % 6) * 140 : 60 + idx * 25;
    return {
      ...n,
      nodeType,
      worldRadius,
      repulseStrength: 1.5,
      x: n.x ?? Math.cos(angle) * dist,
      y: n.y ?? Math.sin(angle) * dist,
      vx: 0,
      vy: 0,
      fx: null,
      fy: null
    };
  });
}

function buildCommunityGroups(nodes, focusId = null, focusedIds = null) {
  const byComm = new Map();
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.community === undefined || n.community === null) continue;
    if (!byComm.has(n.community)) byComm.set(n.community, []);
    byComm.get(n.community).push(n);
  }
  const groups = [];
  byComm.forEach((commNodes, commId) => {
    const isFocused = !focusId || !focusedIds || commNodes.some((n) => focusedIds.has(n.id));
    groups.push({
      id: commId,
      nodes: commNodes,
      color: COMMUNITY_COLORS[commId % COMMUNITY_COLORS.length],
      alpha: isFocused ? 1.0 : 0.22
    });
  });
  return groups;
}

function updateMinimap(minimapCanvas, nodes) {
  if (!minimapCanvas || !nodes || nodes.length === 0) return;
  const ctx = minimapCanvas.getContext('2d');
  if (!ctx) return;

  const mmW = 112;
  const mmH = 68;
  const padPx = 6;
  const dpr = window.devicePixelRatio || 1;
  const tw = Math.floor(mmW * dpr);
  const th = Math.floor(mmH * dpr);
  if (minimapCanvas.width !== tw || minimapCanvas.height !== th) {
    minimapCanvas.width = tw;
    minimapCanvas.height = th;
  }

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, mmW, mmH);

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.x < minX) minX = n.x;
    if (n.x > maxX) maxX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.y > maxY) maxY = n.y;
  }
  const wp = 120;
  minX -= wp;
  maxX += wp;
  minY -= wp;
  maxY += wp;

  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const scale = Math.min((mmW - padPx * 2) / spanX, (mmH - padPx * 2) / spanY);
  const offX = padPx + (mmW - padPx * 2 - spanX * scale) * 0.5;
  const offY = padPx + (mmH - padPx * 2 - spanY * scale) * 0.5;

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const cx = offX + (n.x - minX) * scale;
    const cy = offY + (n.y - minY) * scale;
    const t = n.nodeType || 'file';
    const r = t === 'folder' ? 1.55 : t === 'file' ? 1.05 : 0.75;
    let color = t === 'folder' ? IDE_VISUALS.nodes.folder : t === 'file' ? IDE_VISUALS.nodes.file : IDE_VISUALS.nodes.function;
    if (n.risk === 'high') color = IDE_VISUALS.nodes.riskHigh;
    else if (n.risk === 'medium') color = IDE_VISUALS.nodes.riskMedium;

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
}

function hitTestWorldNode(nodes, wx, wy) {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    const hitR = (n.worldRadius || 18) + 14;
    if (Math.hypot(n.x - wx, n.y - wy) <= hitR) {
      return n;
    }
  }
  return null;
}

function screenToWorld(canvas, cam, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const sx = clientX - rect.left;
  const sy = clientY - rect.top;
  return {
    wx: cam.x + (sx - rect.width * 0.5) / cam.zoom,
    wy: cam.y + (sy - rect.height * 0.5) / cam.zoom
  };
}

function SpatialIdeCard({
  breadcrumb,
  terminalLine,
  outputLine,
  minimapRef,
  showMinimap = true,
  hintText = null,
  overlay = null,
  children
}) {
  const [activeTab, setActiveTab] = useState('terminal');

  return (
    <div
      className="w-full bg-[#121314] border border-[#242628] rounded-xl overflow-hidden shadow-2xl flex flex-col h-[470px] sm:h-[495px] relative font-sans text-left select-none"
      style={{
        '--ide-background': '#121314',
        '--ide-border': '#242628',
        '--ide-text-bright': '#f8fafc',
        '--ide-text-secondary': '#94a3b8'
      }}
    >
      {/* PaneHeader matching Desktop IDE */}
      <div className="h-8 bg-[#191a1b] border-b border-[#242628] px-3 flex items-center justify-between text-[11px] font-mono shrink-0">
        <span className="font-medium text-[#e2e8f0]">Spatial Map</span>
        <div className="flex items-center gap-1.5 text-[10.5px] text-[#64748b]">
          {breadcrumb.map((part, idx) => (
            <span key={part} className="flex items-center gap-1.5">
              {idx > 0 && <span className="opacity-45">&rsaquo;</span>}
              <span className={idx === breadcrumb.length - 1 ? 'text-[#cbd5e1]' : ''}>{part}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Spatial Legend Bar matching PaneContent.jsx */}
      <div className="h-6 bg-[#161719] border-b border-[#242628] px-3 flex items-center gap-3 text-[10px] font-sans text-[#94a3b8] shrink-0 overflow-x-auto [&::-webkit-scrollbar]:hidden">
        <span className="flex items-center gap-1 shrink-0">
          <span className="w-2 h-2 rounded-full bg-[#e4ef61]" /> Folder
        </span>
        <span className="flex items-center gap-1 shrink-0">
          <span className="w-2 h-2 rounded-full bg-[#3b82f6]" /> File
        </span>
        <span className="flex items-center gap-1 shrink-0">
          <span className="w-2 h-2 rounded-full bg-[#8b5cf6]" /> Function
        </span>
        <span className="flex items-center gap-1 shrink-0">
          <span className="w-2 h-2 rounded-full bg-[#f59e0b]" /> Medium Risk
        </span>
        <span className="flex items-center gap-1 shrink-0">
          <span className="w-2 h-2 rounded-full bg-[#ef4444]" /> High Risk
        </span>
        <span className="flex items-center gap-1 shrink-0">
          <span className="w-2 h-2 rounded-full bg-[#9f00ad]" /> Call Edge
        </span>
      </div>

      {/* Pure #121314 Spatial Canvas Area (zero coordinate grid) */}
      <div className="relative flex-1 bg-[#121314] overflow-hidden">
        {children}
        {overlay}

        {hintText && (
          <div className="absolute bottom-2 left-3 text-[10px] font-mono text-[#64748b] pointer-events-none">
            {hintText}
          </div>
        )}

        {/* Sharp-Cornered SpatialMinimap matching SpatialMinimap.jsx */}
        {showMinimap && (
          <div
            className="absolute bottom-2 right-2 pointer-events-none border border-[#242628] bg-[#161719]/92 shadow-md overflow-hidden"
            style={{ width: 112, height: 68 }}
          >
            <canvas ref={minimapRef} className="w-full h-full block" />
          </div>
        )}
      </div>

      {/* Console Panel matching TerminalPanel.jsx (Output | Terminal | Input) */}
      <div className="h-[68px] bg-[#191a1b] border-t border-[#242628] flex flex-col shrink-0">
        <div className="flex items-center justify-between h-6">
          <div className="flex items-center h-full text-[11px]">
            {[
              { id: 'output', label: 'Output' },
              { id: 'terminal', label: 'Terminal' },
              { id: 'input', label: 'Input' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`neuron-tab-card px-3 font-mono cursor-pointer shrink-0 ${
                  activeTab === tab.id ? 'neuron-tab-card-active' : 'neuron-tab-card-inactive'
                }`}
              >
                {tab.label}
              </button>
            ))}
            <div className="flex-grow h-full border-b border-[#242628]" />
          </div>

          <div className="flex items-center gap-1 pr-2 border-b border-[#242628] text-[#64748b]">
            <Play size={11} className="opacity-70" />
            <Terminal size={11} className="opacity-70 ml-1" />
            <Trash2 size={11} className="opacity-70 ml-1" />
          </div>
        </div>

        <div className="flex-1 px-3 py-1.5 font-mono text-[11px] flex items-center overflow-hidden">
          {activeTab === 'terminal' ? (
            <div className="flex items-center gap-1.5 truncate">
              <span className="text-[#3b82f6] font-semibold shrink-0">D:\Neuron&gt;</span>
              <span className="text-[#cbd5e1] truncate">{terminalLine}</span>
              <span className="w-1.5 h-3.5 bg-[#3b82f6] animate-pulse inline-block shrink-0" />
            </div>
          ) : activeTab === 'output' ? (
            <div className="text-[#94a3b8] text-[10.5px] truncate">{outputLine}</div>
          ) : (
            <div className="text-[#64748b] text-[10.5px] truncate">Standard input stream idle</div>
          )}
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------------------
// COMPONENT 1: CRITICAL HOTSPOT DETECTION (100% Real D3 Physics + IDE Looks)
// -------------------------------------------------------------------------
const HOTSPOT_NODES = [
  { id: 'core', label: 'core', nodeType: 'folder', community: 0 },
  { id: 'ml', label: 'ml', nodeType: 'folder', community: 1 },
  { id: 'services', label: 'services', nodeType: 'folder', community: 2 },
  { id: 'parser.py', label: 'parser.py', nodeType: 'file', risk: 'high', community: 0 },
  { id: 'mutator.py', label: 'mutator.py', nodeType: 'file', risk: 'medium', community: 0 },
  { id: 'state.py', label: 'state.py', nodeType: 'file', community: 0 },
  { id: 'analyzer.py', label: 'analyzer.py', nodeType: 'file', risk: 'high', community: 1 },
  { id: 'modularity.py', label: 'modularity.py', nodeType: 'file', community: 1 },
  { id: 'ai_service.py', label: 'ai_service.py', nodeType: 'file', risk: 'medium', community: 2 },
  { id: 'terminal_service.py', label: 'terminal_service.py', nodeType: 'file', community: 2 },
  { id: 'parse_ast()', label: 'parse_ast()', nodeType: 'function', community: 0 },
  { id: 'extract_ast()', label: 'extract_symbols()', nodeType: 'function', community: 0 },
  { id: 'louvain()', label: 'louvain()', nodeType: 'function', community: 1 },
  { id: 'supervise()', label: 'supervise()', nodeType: 'function', community: 2 }
];

const HOTSPOT_LINKS = [
  { source: 'core', target: 'parser.py', type: 'hierarchy' },
  { source: 'core', target: 'mutator.py', type: 'hierarchy' },
  { source: 'core', target: 'state.py', type: 'hierarchy' },
  { source: 'parser.py', target: 'parse_ast()', type: 'hierarchy' },
  { source: 'parser.py', target: 'extract_ast()', type: 'hierarchy' },
  { source: 'ml', target: 'analyzer.py', type: 'hierarchy' },
  { source: 'ml', target: 'modularity.py', type: 'hierarchy' },
  { source: 'modularity.py', target: 'louvain()', type: 'hierarchy' },
  { source: 'services', target: 'ai_service.py', type: 'hierarchy' },
  { source: 'services', target: 'terminal_service.py', type: 'hierarchy' },
  { source: 'ai_service.py', target: 'supervise()', type: 'hierarchy' },
  { source: 'analyzer.py', target: 'parser.py', type: 'call' },
  { source: 'ai_service.py', target: 'mutator.py', type: 'call' },
  { source: 'state.py', target: 'terminal_service.py', type: 'network_bridge' }
];

function HotspotDetectionBox() {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const minimapRef = useRef(null);
  const nebulaBufRef = useRef(null);
  const animFrameRef = useRef(null);

  const nodesRef = useRef([]);
  const linksRef = useRef([]);
  const simRef = useRef(null);
  const camRef = useRef({ x: 0, y: 0, zoom: 0.44 });
  const draggedNodeRef = useRef(null);
  const hoveredNodeRef = useRef(null);
  const isVisibleRef = useRef(false);

  useEffect(() => {
    const nodes = buildWorldNodes(HOTSPOT_NODES);
    const links = HOTSPOT_LINKS.map((l) => ({ ...l }));
    const { simulation } = createIdePhysicsSimulation(nodes, links, { initialTicks: 140 });
    nodesRef.current = nodes;
    linksRef.current = links;
    simRef.current = simulation;

    return () => {
      simulation.stop();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = (now) => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width > 0 && height > 0) {
        const dpr = window.devicePixelRatio || 1;
        if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
          canvas.width = Math.floor(width * dpr);
          canvas.height = Math.floor(height * dpr);
        }

        const nodes = nodesRef.current;
        const links = linksRef.current;
        const fit = computeWorldFitCamera(nodes, width, height, { minZoom: 0.34, maxZoom: 0.46, padWorld: 210 });
        const cam = camRef.current;
        if (!draggedNodeRef.current) {
          cam.x += (fit.x - cam.x) * 0.1;
          cam.y += (fit.y - cam.y) * 0.1;
          cam.zoom += (fit.zoom - cam.zoom) * 0.1;
        }

        const focusId = hoveredNodeRef.current?.id || null;
        const focusedNodeIds = new Set();
        const focusedEdges = new Set();
        if (focusId) {
          focusedNodeIds.add(focusId);
          links.forEach((l) => {
            const sId = l.source.id;
            const tId = l.target.id;
            if (sId === focusId || tId === focusId) {
              focusedNodeIds.add(sId);
              focusedNodeIds.add(tId);
              focusedEdges.add(l);
            }
          });
        }

        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = IDE_VISUALS.background;
        ctx.fillRect(0, 0, width, height);

        const commGroups = buildCommunityGroups(nodes, focusId, focusedNodeIds);
        drawBlurredNebulae(ctx, nebulaBufRef, width, height, dpr, commGroups, {
          zoom: cam.zoom,
          camX: cam.x,
          camY: cam.y,
          blurPx: IDE_VISUALS.nebula.blurRadius
        });

        ctx.save();
        ctx.translate(width * 0.5, height * 0.5);
        ctx.scale(cam.zoom, cam.zoom);
        ctx.translate(-cam.x, -cam.y);

        links.forEach((l) => {
          const isHl = Boolean(focusId && focusedEdges.has(l));
          const isDim = Boolean(focusId && !isHl);
          drawIdeEdge(ctx, l.source.x, l.source.y, l.target.x, l.target.y, l.type, {
            isHighlighted: isHl,
            isDimmed: isDim,
            zoom: cam.zoom,
            time: now
          });
        });

        nodes.forEach((node) => {
          const isHovered = focusId === node.id;
          const isDimmed = Boolean(focusId && !focusedNodeIds.has(node.id));
          drawIdeOrb(ctx, node, {
            isHovered,
            isDimmed,
            zoom: cam.zoom
          });
        });

        ctx.restore();
        ctx.restore();
        updateMinimap(minimapRef.current, nodes);
      }

      if (isVisibleRef.current) {
        animFrameRef.current = requestAnimationFrame(render);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isVisibleRef.current = entry.isIntersecting;
          if (entry.isIntersecting) {
            simRef.current?.restart();
            cancelAnimationFrame(animFrameRef.current);
            animFrameRef.current = requestAnimationFrame(render);
          } else {
            simRef.current?.stop();
            cancelAnimationFrame(animFrameRef.current);
          }
        });
      },
      { rootMargin: '120px 0px 120px 0px' }
    );
    observer.observe(container);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  const handleMouseDown = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { wx, wy } = screenToWorld(canvas, camRef.current, e.clientX, e.clientY);
    const hit = hitTestWorldNode(nodesRef.current, wx, wy);
    if (hit) {
      draggedNodeRef.current = hit;
      hit.fx = hit.x;
      hit.fy = hit.y;
      simRef.current?.alphaTarget(IDE_PHYSICS_CONFIG.DRAGGING_ALPHA).restart();
    }
  };

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { wx, wy } = screenToWorld(canvas, camRef.current, e.clientX, e.clientY);
    if (draggedNodeRef.current) {
      draggedNodeRef.current.fx = wx;
      draggedNodeRef.current.fy = wy;
      return;
    }
    hoveredNodeRef.current = hitTestWorldNode(nodesRef.current, wx, wy);
  };

  const handleMouseUp = () => {
    if (draggedNodeRef.current) {
      draggedNodeRef.current.fx = null;
      draggedNodeRef.current.fy = null;
      draggedNodeRef.current = null;
      simRef.current?.alphaTarget(IDE_PHYSICS_CONFIG.RESTING_ALPHA);
    }
  };

  return (
    <div ref={containerRef} className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
      <div className="lg:col-span-5 flex flex-col justify-center select-none text-left">
        <ScrollWriteHeading
          text="Critical Hotspot Detection"
          as="h2"
          className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white font-sans leading-tight"
        />
        <p className="text-sm sm:text-base text-slate-400 font-sans mt-2 tracking-normal">
          ML Anomaly &amp; Cyclomatic Risk
        </p>
      </div>

      <div className="lg:col-span-7 w-full">
        <SpatialIdeCard
          breadcrumb={['backend', 'core', 'parser.py']}
          terminalLine="parser.py: high cyclomatic hotspot detected (risk=0.89)"
          outputLine="[Neuron ML] XGBoost defect predictor flagged parser.py (+37.7% recall)"
          minimapRef={minimapRef}
          hintText="drag any orb to test D3 spatial physics"
        >
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={() => {
              hoveredNodeRef.current = null;
              handleMouseUp();
            }}
            className="w-full h-full block touch-none cursor-grab active:cursor-grabbing"
          />
        </SpatialIdeCard>
      </div>
    </div>
  );
}

// -------------------------------------------------------------------------
// COMPONENT 2: INTERACTIVE COUPLING (CSP Guard + Real D3 Physics)
// -------------------------------------------------------------------------
const COUPLING_NODES = [
  { id: 'frontend', label: 'frontend', nodeType: 'folder', community: 0 },
  { id: 'useWorkspace.js', label: 'useWorkspace.js', nodeType: 'file', community: 0 },
  { id: 'CodeEditor.jsx', label: 'CodeEditor.jsx', nodeType: 'file', community: 0 },
  { id: 'App.jsx', label: 'App.jsx', nodeType: 'file', community: 0 },
  { id: 'syncMove()', label: 'syncMove()', nodeType: 'function', community: 0 },
  { id: 'backend', label: 'backend', nodeType: 'folder', community: 2 },
  { id: 'websocket_router.py', label: 'websocket_router.py', nodeType: 'file', community: 2 },
  { id: 'parser.py', label: 'parser.py', nodeType: 'file', community: 2 },
  { id: 'ai_service.py', label: 'ai_service.py', nodeType: 'file', community: 2 },
  { id: 'ws_handler()', label: 'ws_handler()', nodeType: 'function', community: 2 },
  { id: 'mutator.py', label: 'mutator.py', nodeType: 'file', risk: 'high', isCritical: true, community: 1 }
];

const COUPLING_LINKS = [
  { source: 'frontend', target: 'useWorkspace.js', type: 'hierarchy' },
  { source: 'frontend', target: 'CodeEditor.jsx', type: 'hierarchy' },
  { source: 'frontend', target: 'App.jsx', type: 'hierarchy' },
  { source: 'useWorkspace.js', target: 'syncMove()', type: 'hierarchy' },
  { source: 'backend', target: 'websocket_router.py', type: 'hierarchy' },
  { source: 'backend', target: 'parser.py', type: 'hierarchy' },
  { source: 'backend', target: 'ai_service.py', type: 'hierarchy' },
  { source: 'websocket_router.py', target: 'ws_handler()', type: 'hierarchy' },
  { source: 'CodeEditor.jsx', target: 'useWorkspace.js', type: 'call' },
  { source: 'ai_service.py', target: 'parser.py', type: 'call' },
  { source: 'useWorkspace.js', target: 'websocket_router.py', type: 'network_bridge' },
  { source: 'parser.py', target: 'mutator.py', type: 'call' }
];

function InteractiveCouplingBox() {
  const [showHarmfulPopup, setShowHarmfulPopup] = useState(false);
  const showHarmfulPopupRef = useRef(false);
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const minimapRef = useRef(null);
  const nebulaBufRef = useRef(null);
  const animFrameRef = useRef(null);

  const nodesRef = useRef([]);
  const linksRef = useRef([]);
  const simRef = useRef(null);
  const linkForceRef = useRef(null);
  const camRef = useRef({ x: 0, y: 0, zoom: 0.44 });
  const shockwavesRef = useRef([]);
  const dragConnectRef = useRef({
    isConnecting: false,
    fromNode: null,
    wx: 0,
    wy: 0,
    hoverTarget: null,
    isBlockedTarget: false
  });
  const startTimeRef = useRef(0);
  const isVisibleRef = useRef(false);

  useEffect(() => {
    const nodes = buildWorldNodes(COUPLING_NODES);
    const links = COUPLING_LINKS.map((l) => ({ ...l }));
    const { simulation, linkForce } = createIdePhysicsSimulation(nodes, links, { initialTicks: 140 });
    nodesRef.current = nodes;
    linksRef.current = links;
    simRef.current = simulation;
    linkForceRef.current = linkForce;
    startTimeRef.current = performance.now();

    return () => {
      simulation.stop();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let lastShockwaveTime = 0;

    const render = (now) => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width > 0 && height > 0) {
        const dpr = window.devicePixelRatio || 1;
        if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
          canvas.width = Math.floor(width * dpr);
          canvas.height = Math.floor(height * dpr);
        }

        const nodes = nodesRef.current;
        const links = linksRef.current;
        const nodeMap = new Map(nodes.map((n) => [n.id, n]));
        const fit = computeWorldFitCamera(nodes, width, height, { minZoom: 0.34, maxZoom: 0.46, padWorld: 210 });
        const cam = camRef.current;
        cam.x += (fit.x - cam.x) * 0.1;
        cam.y += (fit.y - cam.y) * 0.1;
        cam.zoom += (fit.zoom - cam.zoom) * 0.1;

        const loopTime = 3600;
        const elapsed = isVisibleRef.current ? ((now - startTimeRef.current) % loopTime) : 0;
        const isAutoDemo = !dragConnectRef.current.isConnecting && isVisibleRef.current;
        const originNode = nodeMap.get('useWorkspace.js') || nodes[1];
        const critNode = nodeMap.get('mutator.py');

        const isAutoBlocked = isAutoDemo && elapsed >= 1750 && elapsed < 2850;
        const isUserBlocked = dragConnectRef.current.isConnecting && dragConnectRef.current.isBlockedTarget;
        const shouldShowBlocked = isVisibleRef.current && (isAutoBlocked || isUserBlocked);

        if (shouldShowBlocked && !showHarmfulPopupRef.current) {
          showHarmfulPopupRef.current = true;
          setShowHarmfulPopup(true);
          if (critNode && now - lastShockwaveTime > 900) {
            shockwavesRef.current.push({ x: critNode.x, y: critNode.y, radius: 22, alpha: 0.95 });
            lastShockwaveTime = now;
          }
        } else if (!shouldShowBlocked && showHarmfulPopupRef.current) {
          showHarmfulPopupRef.current = false;
          setShowHarmfulPopup(false);
        }

        const focusNode = dragConnectRef.current.hoverTarget || dragConnectRef.current.fromNode;
        const focusId = focusNode?.id || null;
        const focusedNodeIds = new Set();
        const focusedEdges = new Set();
        if (focusId) {
          focusedNodeIds.add(focusId);
          links.forEach((l) => {
            if (l.source.id === focusId || l.target.id === focusId) {
              focusedNodeIds.add(l.source.id);
              focusedNodeIds.add(l.target.id);
              focusedEdges.add(l);
            }
          });
        }

        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = IDE_VISUALS.background;
        ctx.fillRect(0, 0, width, height);

        const commGroups = buildCommunityGroups(nodes, focusId, focusedNodeIds);
        drawBlurredNebulae(ctx, nebulaBufRef, width, height, dpr, commGroups, {
          zoom: cam.zoom,
          camX: cam.x,
          camY: cam.y,
          blurPx: IDE_VISUALS.nebula.blurRadius
        });

        ctx.save();
        ctx.translate(width * 0.5, height * 0.5);
        ctx.scale(cam.zoom, cam.zoom);
        ctx.translate(-cam.x, -cam.y);

        links.forEach((l) => {
          const isHl = Boolean(focusId && focusedEdges.has(l));
          const isDim = Boolean(focusId && !isHl);
          drawIdeEdge(ctx, l.source.x, l.source.y, l.target.x, l.target.y, l.type, {
            isHighlighted: isHl,
            isDimmed: isDim,
            zoom: cam.zoom,
            time: now
          });
        });

        // Automated AC-3 CSP coupling beam demo
        if (isAutoDemo && originNode && critNode) {
          const beamProgress = elapsed < 1750
            ? Math.min(1, elapsed / 1150)
            : elapsed < 2850
              ? 1
              : Math.max(0, 1 - (elapsed - 2850) / 500);

          if (beamProgress > 0.05) {
            const bx = originNode.x + (critNode.x - originNode.x) * beamProgress;
            const by = originNode.y + (critNode.y - originNode.y) * beamProgress;
            ctx.save();
            ctx.setLineDash([12, 8]);
            ctx.beginPath();
            ctx.moveTo(originNode.x, originNode.y);
            ctx.lineTo(bx, by);
            ctx.strokeStyle = isAutoBlocked ? '#ef4444' : '#38bdf8';
            ctx.lineWidth = isAutoBlocked ? 4.5 : 3.2;
            ctx.stroke();
            ctx.restore();
          }
        }

        // Interactive user drag coupling line
        if (dragConnectRef.current.isConnecting && dragConnectRef.current.fromNode) {
          const from = dragConnectRef.current.fromNode;
          const target = dragConnectRef.current.hoverTarget;
          const tx = target ? target.x : dragConnectRef.current.wx;
          const ty = target ? target.y : dragConnectRef.current.wy;
          ctx.save();
          ctx.setLineDash([12, 8]);
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.lineTo(tx, ty);
          ctx.strokeStyle = dragConnectRef.current.isBlockedTarget ? '#ef4444' : '#00f0ff';
          ctx.lineWidth = 4.0;
          ctx.stroke();
          ctx.restore();
        }

        // CSP rejection shockwaves (strictly emitted when a violation is blocked)
        for (let i = shockwavesRef.current.length - 1; i >= 0; i--) {
          const sw = shockwavesRef.current[i];
          sw.radius += 6.5;
          sw.alpha -= 0.025;
          if (sw.alpha <= 0) {
            shockwavesRef.current.splice(i, 1);
            continue;
          }
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(239, 68, 68, ${sw.alpha})`;
          ctx.lineWidth = 4.2;
          ctx.stroke();
        }

        nodes.forEach((node) => {
          const isHov = dragConnectRef.current.hoverTarget?.id === node.id || dragConnectRef.current.fromNode?.id === node.id;
          const isDim = Boolean(focusId && !focusedNodeIds.has(node.id));
          drawIdeOrb(ctx, node, {
            isHovered: isHov,
            isDimmed: isDim,
            zoom: cam.zoom
          });
        });

        ctx.restore();
        ctx.restore();
        updateMinimap(minimapRef.current, nodes);
      }

      if (isVisibleRef.current) {
        animFrameRef.current = requestAnimationFrame(render);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isVisibleRef.current = entry.isIntersecting;
          if (entry.isIntersecting) {
            startTimeRef.current = performance.now();
            simRef.current?.restart();
            cancelAnimationFrame(animFrameRef.current);
            animFrameRef.current = requestAnimationFrame(render);
          } else {
            simRef.current?.stop();
            cancelAnimationFrame(animFrameRef.current);
            setShowHarmfulPopup(false);
            showHarmfulPopupRef.current = false;
          }
        });
      },
      { rootMargin: '120px 0px 120px 0px' }
    );
    observer.observe(container);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  const handleMouseDown = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { wx, wy } = screenToWorld(canvas, camRef.current, e.clientX, e.clientY);
    const hit = hitTestWorldNode(nodesRef.current, wx, wy);
    if (hit) {
      dragConnectRef.current = {
        isConnecting: true,
        fromNode: hit,
        wx,
        wy,
        hoverTarget: null,
        isBlockedTarget: false
      };
    }
  };

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas || !dragConnectRef.current.isConnecting) return;
    const { wx, wy } = screenToWorld(canvas, camRef.current, e.clientX, e.clientY);
    dragConnectRef.current.wx = wx;
    dragConnectRef.current.wy = wy;
    const from = dragConnectRef.current.fromNode;
    const hit = hitTestWorldNode(nodesRef.current, wx, wy);
    const target = hit && hit.id !== from?.id ? hit : null;
    dragConnectRef.current.hoverTarget = target;
    dragConnectRef.current.isBlockedTarget = Boolean(target?.isCritical || (target && from?.isCritical));
  };

  const handleMouseUp = () => {
    if (dragConnectRef.current.isConnecting) {
      const target = dragConnectRef.current.hoverTarget;
      const from = dragConnectRef.current.fromNode;
      if (target && from && target.id !== from.id && !from.isCritical && !target.isCritical) {
        const isLaser = (from.id === 'useWorkspace.js' && target.id === 'websocket_router.py') ||
          (from.id === 'websocket_router.py' && target.id === 'useWorkspace.js');
        linksRef.current.push({
          source: from,
          target,
          type: isLaser ? 'network_bridge' : 'call'
        });
        linkForceRef.current?.links(linksRef.current);
        simRef.current?.alpha(0.3).restart();
      } else if (dragConnectRef.current.isBlockedTarget && target) {
        shockwavesRef.current.push({ x: target.x, y: target.y, radius: 22, alpha: 0.95 });
      }
    }
    dragConnectRef.current.isConnecting = false;
    dragConnectRef.current.fromNode = null;
    dragConnectRef.current.hoverTarget = null;
    dragConnectRef.current.isBlockedTarget = false;
  };

  return (
    <div ref={containerRef} className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
      <div className="lg:col-span-7 w-full order-2 lg:order-1">
        <SpatialIdeCard
          breadcrumb={['ai', 'csp_guard.py']}
          terminalLine="ac3_validate_refactor(): cycle guard active (1.2 ms)"
          outputLine="[CSP Guard] AC-3 constraint check prevents direct mutator.py bypass"
          minimapRef={minimapRef}
          hintText="drag between orbs to couple conduits"
          overlay={showHarmfulPopup ? (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 pointer-events-none z-20 flex items-center gap-2 px-3 py-1 rounded-full bg-[#18080a]/95 border border-red-500/45 text-red-200 text-[11px] font-mono shadow-lg whitespace-nowrap">
              <ShieldAlert size={13} className="text-red-400 shrink-0" />
              <span>CSP Guard: Direct Mutation Blocked. Must route via websocket_router.py</span>
            </div>
          ) : null}
        >
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            className="w-full h-full block touch-none cursor-crosshair"
          />
        </SpatialIdeCard>
      </div>

      <div className="lg:col-span-5 flex flex-col justify-center select-none text-left order-1 lg:order-2">
        <ScrollWriteHeading
          text="Interactive Coupling"
          as="h2"
          className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white font-sans leading-tight"
        />
        <p className="text-sm sm:text-base text-slate-400 font-sans mt-2 tracking-normal">
          AC-3 CSP Conduit Guard
        </p>
      </div>
    </div>
  );
}

// -------------------------------------------------------------------------
// COMPONENT 3: DEEP CODE INSPECTION (Focus Warp + AST Code Peek)
// -------------------------------------------------------------------------
const INSPECTION_NODES = [
  {
    id: 'core',
    label: 'core',
    path: 'backend/core',
    nodeType: 'folder',
    community: 0,
    metrics: { community: 'Core Backend', entropy: '3.40 bits', pagerank: '0.072', betweenness: '0.064', fanInOut: 'In: 1 | Out: 4' },
    codeSnippet: ['# backend/core/__init__.py', 'from .parser import CodebaseASTParser', 'from .mutator import apply_refactor']
  },
  {
    id: 'parser',
    label: 'parser.py',
    path: 'backend/core/parser.py',
    nodeType: 'file',
    community: 0,
    risk: 'high',
    metrics: { community: 'Core Backend', entropy: '4.82 bits', pagerank: '0.048', betweenness: '0.035', fanInOut: 'In: 4 | Out: 7' },
    codeSnippet: ['def parse_ast(self, content: str):', '    tree = ast.parse(content)', '    return self.extract_symbols(tree)']
  },
  {
    id: 'mutator',
    label: 'mutator.py',
    path: 'backend/core/mutator.py',
    nodeType: 'file',
    community: 0,
    risk: 'medium',
    metrics: { community: 'Core Backend', entropy: '4.15 bits', pagerank: '0.032', betweenness: '0.021', fanInOut: 'In: 3 | Out: 5' },
    codeSnippet: ['def apply_refactor(self, mutation):', '    self.backup_state()', '    return self.execute_ast(mutation)']
  },
  {
    id: 'analyzer',
    label: 'analyzer.py',
    path: 'backend/ml/analyzer.py',
    nodeType: 'file',
    community: 1,
    risk: 'high',
    metrics: { community: 'Graph ML Engine', entropy: '4.95 bits', pagerank: '0.065', betweenness: '0.058', fanInOut: 'In: 6 | Out: 8' },
    codeSnippet: ['def analyze_graph_ml(nodes, edges):', '    comms = louvain_communities(G)', '    return {"communities": comms}']
  },
  {
    id: 'ml',
    label: 'ml',
    path: 'backend/ml',
    nodeType: 'folder',
    community: 1,
    metrics: { community: 'Graph ML Engine', entropy: '3.78 bits', pagerank: '0.054', betweenness: '0.041', fanInOut: 'In: 2 | Out: 5' },
    codeSnippet: ['# backend/ml/__init__.py', 'from .analyzer import analyze_graph_ml']
  },
  {
    id: 'parse_ast',
    label: 'parse_ast()',
    path: 'backend/core/parser.py::parse_ast',
    nodeType: 'function',
    community: 0,
    metrics: { community: 'Core Backend', entropy: '2.94 bits', pagerank: '0.024', betweenness: '0.014', fanInOut: 'In: 2 | Out: 3' },
    codeSnippet: ['def parse_ast(self, source: str):', '    cst = libcst.parse_module(source)', '    return cst.visit(SymbolVisitor())']
  }
];

const INSPECTION_LINKS = [
  { source: 'core', target: 'parser', type: 'hierarchy' },
  { source: 'core', target: 'mutator', type: 'hierarchy' },
  { source: 'ml', target: 'analyzer', type: 'hierarchy' },
  { source: 'parser', target: 'parse_ast', type: 'hierarchy' },
  { source: 'analyzer', target: 'parser', type: 'call' },
  { source: 'mutator', target: 'parser', type: 'call' },
  { source: 'mutator', target: 'analyzer', type: 'call' }
];

function DeepCodeInspectionBox() {
  const [selectedNode, setSelectedNode] = useState(INSPECTION_NODES[1]);
  const [isHoveringBall, setIsHoveringBall] = useState(false);
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const minimapRef = useRef(null);
  const nebulaBufRef = useRef(null);
  const animFrameRef = useRef(null);

  const nodesRef = useRef([]);
  const linksRef = useRef([]);
  const simRef = useRef(null);
  const focusedIdRef = useRef('parser');
  const camRef = useRef({ x: 0, y: 0, zoom: 0.45 });
  const draggedNodeRef = useRef(null);
  const isVisibleRef = useRef(false);

  useEffect(() => {
    const nodes = buildWorldNodes(INSPECTION_NODES);
    const links = INSPECTION_LINKS.map((l) => ({ ...l }));
    const { simulation } = createIdePhysicsSimulation(nodes, links, { initialTicks: 140 });
    nodesRef.current = nodes;
    linksRef.current = links;
    simRef.current = simulation;

    return () => {
      simulation.stop();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = (now) => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width > 0 && height > 0) {
        const dpr = window.devicePixelRatio || 1;
        if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
          canvas.width = Math.floor(width * dpr);
          canvas.height = Math.floor(height * dpr);
        }

        const nodes = nodesRef.current;
        const links = linksRef.current;
        const focusId = focusedIdRef.current;
        const targetNode = nodes.find((n) => n.id === focusId);

        const baseFit = computeWorldFitCamera(nodes, width, height, { minZoom: 0.36, maxZoom: 0.48, padWorld: 200 });
        const targetCamX = targetNode ? targetNode.x * 0.42 : baseFit.x;
        const targetCamY = targetNode ? targetNode.y * 0.42 : baseFit.y;
        const targetZoom = targetNode ? Math.min(0.56, baseFit.zoom * 1.15) : baseFit.zoom;

        const cam = camRef.current;
        if (!draggedNodeRef.current) {
          cam.x += (targetCamX - cam.x) * 0.08;
          cam.y += (targetCamY - cam.y) * 0.08;
          cam.zoom += (targetZoom - cam.zoom) * 0.08;
        }

        const focusedNodeIds = new Set([focusId]);
        const focusedEdges = new Set();
        links.forEach((l) => {
          if (l.source.id === focusId || l.target.id === focusId) {
            focusedNodeIds.add(l.source.id);
            focusedNodeIds.add(l.target.id);
            focusedEdges.add(l);
          }
        });

        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = IDE_VISUALS.background;
        ctx.fillRect(0, 0, width, height);

        const commGroups = buildCommunityGroups(nodes, focusId, focusedNodeIds);
        drawBlurredNebulae(ctx, nebulaBufRef, width, height, dpr, commGroups, {
          zoom: cam.zoom,
          camX: cam.x,
          camY: cam.y,
          blurPx: IDE_VISUALS.nebula.blurRadius
        });

        ctx.save();
        ctx.translate(width * 0.5, height * 0.5);
        ctx.scale(cam.zoom, cam.zoom);
        ctx.translate(-cam.x, -cam.y);

        links.forEach((l) => {
          const isHl = focusedEdges.has(l);
          drawIdeEdge(ctx, l.source.x, l.source.y, l.target.x, l.target.y, l.type, {
            isHighlighted: isHl,
            isDimmed: !isHl,
            zoom: cam.zoom,
            time: now
          });
        });

        nodes.forEach((node) => {
          const isSelected = node.id === focusId;
          const isDimmed = !focusedNodeIds.has(node.id);
          drawIdeOrb(ctx, node, {
            isSelected,
            isDimmed,
            zoom: cam.zoom
          });
        });

        ctx.restore();
        ctx.restore();
        updateMinimap(minimapRef.current, nodes);
      }

      if (isVisibleRef.current) {
        animFrameRef.current = requestAnimationFrame(render);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isVisibleRef.current = entry.isIntersecting;
          if (entry.isIntersecting) {
            simRef.current?.restart();
            cancelAnimationFrame(animFrameRef.current);
            animFrameRef.current = requestAnimationFrame(render);
          } else {
            simRef.current?.stop();
            cancelAnimationFrame(animFrameRef.current);
          }
        });
      },
      { rootMargin: '120px 0px 120px 0px' }
    );
    observer.observe(container);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  const handlePointerDown = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { wx, wy } = screenToWorld(canvas, camRef.current, e.clientX, e.clientY);
    const hit = hitTestWorldNode(nodesRef.current, wx, wy);
    if (hit) {
      focusedIdRef.current = hit.id;
      const spec = INSPECTION_NODES.find((n) => n.id === hit.id);
      if (spec) setSelectedNode(spec);
      draggedNodeRef.current = hit;
      hit.fx = hit.x;
      hit.fy = hit.y;
      simRef.current?.alphaTarget(IDE_PHYSICS_CONFIG.DRAGGING_ALPHA).restart();
    }
  };

  const handlePointerMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { wx, wy } = screenToWorld(canvas, camRef.current, e.clientX, e.clientY);
    if (draggedNodeRef.current) {
      draggedNodeRef.current.fx = wx;
      draggedNodeRef.current.fy = wy;
      return;
    }
    setIsHoveringBall(Boolean(hitTestWorldNode(nodesRef.current, wx, wy)));
  };

  const handlePointerUp = () => {
    if (draggedNodeRef.current) {
      draggedNodeRef.current.fx = null;
      draggedNodeRef.current.fy = null;
      draggedNodeRef.current = null;
      simRef.current?.alphaTarget(IDE_PHYSICS_CONFIG.RESTING_ALPHA);
    }
  };

  const riskBadgeColor = selectedNode.risk === 'high'
    ? IDE_VISUALS.nodes.riskHigh
    : selectedNode.risk === 'medium'
      ? IDE_VISUALS.nodes.riskMedium
      : IDE_VISUALS.nodes.file;

  return (
    <div ref={containerRef} className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
      <div className="lg:col-span-5 flex flex-col justify-center select-none text-left">
        <ScrollWriteHeading
          text="Deep Code Inspection"
          as="h2"
          className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white font-sans leading-tight"
        />
        <p className="text-sm sm:text-base text-slate-400 font-sans mt-2 tracking-normal">
          AST Topology &amp; ML Telemetry
        </p>
      </div>

      <div className="lg:col-span-7 w-full">
        <SpatialIdeCard
          breadcrumb={['backend', 'core', selectedNode.label]}
          terminalLine={`inspect(${selectedNode.label}): 58 AST symbols indexed · 0 syntax errors`}
          outputLine="[Vector Omni-Search] Sub-millisecond symbol peek & dependency trace active"
          minimapRef={minimapRef}
          showMinimap={false}
          hintText="click any orb to warp & inspect"
          overlay={
            <div className="hidden sm:block absolute bottom-2.5 right-2.5 w-[240px] rounded-md border border-[#242628] bg-[#161719]/92 backdrop-blur-md p-2.5 pointer-events-none z-10 shadow-xl">
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#242628]">
                <span className="font-mono text-[10px] text-[#94a3b8] uppercase tracking-wider">AST Code Peek</span>
                <span
                  className="font-mono text-[9.5px] font-semibold px-1.5 py-0.5 rounded"
                  style={{
                    color: riskBadgeColor,
                    backgroundColor: hexToRgba(riskBadgeColor, 0.14)
                  }}
                >
                  {(selectedNode.risk || 'clean').toUpperCase()}
                </span>
              </div>
              <div className="mt-1.5 font-mono text-[10.5px] text-[#e2e8f0] truncate">{selectedNode.path}</div>
              <div className="text-[9.5px] font-mono text-[#64748b] mt-0.5 truncate">
                {selectedNode.metrics.fanInOut} · H={selectedNode.metrics.entropy}
              </div>
              <pre className="mt-1.5 pt-1.5 border-t border-[#242628] font-mono text-[10px] leading-[1.4] text-[#94a3b8] overflow-hidden">
                {selectedNode.codeSnippet.join('\n')}
              </pre>
            </div>
          }
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className={`w-full h-full block touch-none ${isHoveringBall ? 'cursor-pointer' : 'cursor-default'}`}
          />
        </SpatialIdeCard>
      </div>
    </div>
  );
}

// -------------------------------------------------------------------------
// COMPONENT 4: CLUSTER DETECTION (Weighted Louvain Nebulae + Blur(35) + Real D3)
// -------------------------------------------------------------------------
const CLUSTER_NODES = [
  { id: 'core', label: 'core', nodeType: 'folder', community: 0 },
  { id: 'parser.py', label: 'parser.py', nodeType: 'file', risk: 'high', community: 0 },
  { id: 'mutator.py', label: 'mutator.py', nodeType: 'file', risk: 'medium', community: 0 },
  { id: 'state.py', label: 'state.py', nodeType: 'file', community: 0 },
  { id: 'parse_ast()', label: 'parse_ast()', nodeType: 'function', community: 0 },

  { id: 'ml', label: 'ml', nodeType: 'folder', community: 1 },
  { id: 'analyzer.py', label: 'analyzer.py', nodeType: 'file', risk: 'high', community: 1 },
  { id: 'modularity.py', label: 'modularity.py', nodeType: 'file', community: 1 },
  { id: 'louvain()', label: 'louvain()', nodeType: 'function', community: 1 },
  { id: 'pagerank()', label: 'pagerank()', nodeType: 'function', community: 1 },

  { id: 'services', label: 'services', nodeType: 'folder', community: 2 },
  { id: 'websocket_router.py', label: 'websocket_router.py', nodeType: 'file', community: 2 },
  { id: 'ai_service.py', label: 'ai_service.py', nodeType: 'file', community: 2 },
  { id: 'terminal_service.py', label: 'terminal_service.py', nodeType: 'file', community: 2 },
  { id: 'supervise()', label: 'supervise()', nodeType: 'function', community: 2 }
];

const CLUSTER_LINKS = [
  { source: 'core', target: 'parser.py', type: 'hierarchy' },
  { source: 'core', target: 'mutator.py', type: 'hierarchy' },
  { source: 'core', target: 'state.py', type: 'hierarchy' },
  { source: 'parser.py', target: 'parse_ast()', type: 'hierarchy' },

  { source: 'ml', target: 'analyzer.py', type: 'hierarchy' },
  { source: 'ml', target: 'modularity.py', type: 'hierarchy' },
  { source: 'modularity.py', target: 'louvain()', type: 'hierarchy' },
  { source: 'analyzer.py', target: 'pagerank()', type: 'hierarchy' },

  { source: 'services', target: 'websocket_router.py', type: 'hierarchy' },
  { source: 'services', target: 'ai_service.py', type: 'hierarchy' },
  { source: 'services', target: 'terminal_service.py', type: 'hierarchy' },
  { source: 'ai_service.py', target: 'supervise()', type: 'hierarchy' },

  { source: 'websocket_router.py', target: 'analyzer.py', type: 'network_bridge' },
  { source: 'analyzer.py', target: 'parser.py', type: 'call' },
  { source: 'ai_service.py', target: 'mutator.py', type: 'call' }
];

function ClusterDetectionBox() {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const minimapRef = useRef(null);
  const nebulaBufRef = useRef(null);
  const animFrameRef = useRef(null);

  const nodesRef = useRef([]);
  const linksRef = useRef([]);
  const simRef = useRef(null);
  const camRef = useRef({ x: 0, y: 0, zoom: 0.44 });
  const draggedNodeRef = useRef(null);
  const hoveredNodeRef = useRef(null);
  const isVisibleRef = useRef(false);

  useEffect(() => {
    const nodes = buildWorldNodes(CLUSTER_NODES);
    const links = CLUSTER_LINKS.map((l) => ({ ...l }));
    const { simulation } = createIdePhysicsSimulation(nodes, links, { initialTicks: 140 });
    nodesRef.current = nodes;
    linksRef.current = links;
    simRef.current = simulation;

    return () => {
      simulation.stop();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = (now) => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width > 0 && height > 0) {
        const dpr = window.devicePixelRatio || 1;
        if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
          canvas.width = Math.floor(width * dpr);
          canvas.height = Math.floor(height * dpr);
        }

        const nodes = nodesRef.current;
        const links = linksRef.current;
        const fit = computeWorldFitCamera(nodes, width, height, { minZoom: 0.34, maxZoom: 0.46, padWorld: 210 });
        const cam = camRef.current;
        if (!draggedNodeRef.current) {
          cam.x += (fit.x - cam.x) * 0.1;
          cam.y += (fit.y - cam.y) * 0.1;
          cam.zoom += (fit.zoom - cam.zoom) * 0.1;
        }

        const focusId = hoveredNodeRef.current?.id || null;
        const focusedNodeIds = new Set();
        const focusedEdges = new Set();
        if (focusId) {
          focusedNodeIds.add(focusId);
          links.forEach((l) => {
            if (l.source.id === focusId || l.target.id === focusId) {
              focusedNodeIds.add(l.source.id);
              focusedNodeIds.add(l.target.id);
              focusedEdges.add(l);
            }
          });
        }

        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = IDE_VISUALS.background;
        ctx.fillRect(0, 0, width, height);

        // Exact IDE Louvain nebulae: no synthetic colored headings painted over clouds
        const commGroups = buildCommunityGroups(nodes, focusId, focusedNodeIds);
        drawBlurredNebulae(ctx, nebulaBufRef, width, height, dpr, commGroups, {
          zoom: cam.zoom,
          camX: cam.x,
          camY: cam.y,
          blurPx: IDE_VISUALS.nebula.blurRadius
        });

        ctx.save();
        ctx.translate(width * 0.5, height * 0.5);
        ctx.scale(cam.zoom, cam.zoom);
        ctx.translate(-cam.x, -cam.y);

        links.forEach((l) => {
          const isHl = Boolean(focusId && focusedEdges.has(l));
          const isDim = Boolean(focusId && !isHl);
          drawIdeEdge(ctx, l.source.x, l.source.y, l.target.x, l.target.y, l.type, {
            isHighlighted: isHl,
            isDimmed: isDim,
            zoom: cam.zoom,
            time: now
          });
        });

        nodes.forEach((node) => {
          drawIdeOrb(ctx, node, {
            isHovered: focusId === node.id,
            isDimmed: Boolean(focusId && !focusedNodeIds.has(node.id)),
            zoom: cam.zoom
          });
        });

        ctx.restore();
        ctx.restore();
        updateMinimap(minimapRef.current, nodes);
      }

      if (isVisibleRef.current) {
        animFrameRef.current = requestAnimationFrame(render);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isVisibleRef.current = entry.isIntersecting;
          if (entry.isIntersecting) {
            simRef.current?.restart();
            cancelAnimationFrame(animFrameRef.current);
            animFrameRef.current = requestAnimationFrame(render);
          } else {
            simRef.current?.stop();
            cancelAnimationFrame(animFrameRef.current);
          }
        });
      },
      { rootMargin: '120px 0px 120px 0px' }
    );
    observer.observe(container);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  const handleMouseDown = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { wx, wy } = screenToWorld(canvas, camRef.current, e.clientX, e.clientY);
    const hit = hitTestWorldNode(nodesRef.current, wx, wy);
    if (hit) {
      draggedNodeRef.current = hit;
      hit.fx = hit.x;
      hit.fy = hit.y;
      simRef.current?.alphaTarget(IDE_PHYSICS_CONFIG.DRAGGING_ALPHA).restart();
    }
  };

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { wx, wy } = screenToWorld(canvas, camRef.current, e.clientX, e.clientY);
    if (draggedNodeRef.current) {
      draggedNodeRef.current.fx = wx;
      draggedNodeRef.current.fy = wy;
      return;
    }
    hoveredNodeRef.current = hitTestWorldNode(nodesRef.current, wx, wy);
  };

  const handleMouseUp = () => {
    if (draggedNodeRef.current) {
      draggedNodeRef.current.fx = null;
      draggedNodeRef.current.fy = null;
      draggedNodeRef.current = null;
      simRef.current?.alphaTarget(IDE_PHYSICS_CONFIG.RESTING_ALPHA);
    }
  };

  return (
    <div ref={containerRef} className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
      <div className="lg:col-span-7 w-full order-2 lg:order-1">
        <SpatialIdeCard
          breadcrumb={['backend', 'ml', 'analyzer.py']}
          terminalLine="[Neuron ML] Louvain modularity detected 3 nebulae (Q=0.742)"
          outputLine="[INFO] Louvain partitioning converged across 15 active nodes."
          minimapRef={minimapRef}
          hintText="drag orbs to reshape D3 Louvain nebulae"
        >
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={() => {
              hoveredNodeRef.current = null;
              handleMouseUp();
            }}
            className="w-full h-full block touch-none cursor-grab active:cursor-grabbing"
          />
        </SpatialIdeCard>
      </div>

      <div className="lg:col-span-5 flex flex-col justify-center select-none text-left order-1 lg:order-2">
        <ScrollWriteHeading
          text="Cluster Detection"
          as="h2"
          className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white font-sans leading-tight"
        />
        <p className="text-sm sm:text-base text-slate-400 font-sans mt-2 tracking-normal">
          Automated Louvain Community Discovery
        </p>
      </div>
    </div>
  );
}

// =========================================================================
// MAIN EXPORT
// =========================================================================
export default function SpatialSnippetsShowcase() {
  return (
    <section className="mb-24 sm:mb-32 w-full space-y-20 sm:space-y-28 text-left">
      <HotspotDetectionBox />
      <InteractiveCouplingBox />
      <DeepCodeInspectionBox />
      <ClusterDetectionBox />
    </section>
  );
}
