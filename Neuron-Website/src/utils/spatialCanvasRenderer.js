import { polygonHull } from './polygonHull';

/**
 * Exact Neuron Desktop IDE (v1.2.0) visual tokens from
 * frontend/src/config/engineConfig.js and frontend/src/components/canvas/PixiSpatialEngine.jsx
 */
export const IDE_VISUALS = {
  background: '#121314',
  primaryBar: '#121212',
  secondaryBar: '#191a1b',
  surface: '#161719',
  surfaceActive: '#2a2c2e',
  border: '#242628',
  accent: '#3b82f6',
  nodes: {
    folder: '#e4ef61',
    file: '#3b82f6',
    function: '#8b5cf6',
    riskMedium: '#f59e0b',
    riskHigh: '#ef4444',
    hover: '#60a5fa',
    selected: '#67e8f9'
  },
  sizes: {
    folder: 36,
    file: 18,
    function: 10
  },
  edges: {
    hierarchy: '#6d6d6d',
    call: '#9f00ad',
    import: '#38bdf8',
    bridge: '#00f0ff',
    hierarchyGlow: '#60a5fa',
    callGlow: '#ff0000',
    importGlow: '#67e8f9',
    bridgeGlow: '#00ffff',
    opacityNormal: 0.45,
    opacityDimmed: 0.04
  },
  nebula: {
    blurRadius: 35,
    padding: 80,
    strokeWidth: 34,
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

export function hexToRgba(hex, alpha = 1) {
  const clean = String(hex || '#3b82f6').replace('#', '').trim();
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Computes auto-fit viewport { x, y, zoom } centering world-space nodes inside width x height.
 */
export function computeWorldFitCamera(
  nodes,
  width,
  height,
  { minZoom = 0.28, maxZoom = 0.48, padWorld = 180 } = {}
) {
  if (!nodes || nodes.length === 0) return { x: 0, y: 0, zoom: Math.min(maxZoom, 0.45) };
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
  if (count === 0) return { x: 0, y: 0, zoom: Math.min(maxZoom, 0.45) };
  const spanX = Math.max(480, (maxX - minX) + padWorld);
  const spanY = Math.max(320, (maxY - minY) + padWorld);
  const vw = Math.max(240, width || 640);
  const vh = Math.max(180, height || 360);
  const fitZoom = Math.max(minZoom, Math.min(maxZoom, Math.min(vw / spanX, vh / spanY)));
  return {
    x: (minX + maxX) * 0.5,
    y: (minY + maxY) * 0.5,
    zoom: fitZoom
  };
}

/**
 * Traces a C1-continuous closed quadratic B-spline curve through convex hull midpoints,
 * matching PixiSpatialEngine.jsx's nebula geometry.
 */
function traceSmoothHull(ctx, hull) {
  const hLen = hull.length;
  if (hLen < 3) return;
  const startMidX = (hull[hLen - 1][0] + hull[0][0]) * 0.5;
  const startMidY = (hull[hLen - 1][1] + hull[0][1]) * 0.5;
  ctx.beginPath();
  ctx.moveTo(startMidX, startMidY);
  for (let i = 0; i < hLen; i++) {
    const curr = hull[i];
    const next = hull[(i + 1) % hLen];
    const midX = (curr[0] + next[0]) * 0.5;
    const midY = (curr[1] + next[1]) * 0.5;
    ctx.quadraticCurveTo(curr[0], curr[1], midX, midY);
  }
  ctx.closePath();
}

/**
 * Renders genuine BlurFilter(35) Louvain community nebulae matching PixiSpatialEngine.jsx:1053-1160.
 * World-space coordinates are transformed via (camX, camY, zoom) onto a padded offscreen canvas
 * filtered by 35px Gaussian blur, with fillOpacity = 0.08 and strokeOpacity = 0.20.
 */
export function drawBlurredNebulae(
  mainCtx,
  bufferRef,
  width,
  height,
  dpr,
  communities,
  { zoom = 0.45, camX = 0, camY = 0, blurPx = IDE_VISUALS.nebula.blurRadius } = {}
) {
  if (!communities || communities.length === 0 || width <= 0 || height <= 0) return;

  const bleed = Math.ceil(blurPx * 2.4);
  const bufW = Math.ceil((width + bleed * 2) * dpr);
  const bufH = Math.ceil((height + bleed * 2) * dpr);

  if (!bufferRef.current && typeof document !== 'undefined') {
    bufferRef.current = document.createElement('canvas');
  }
  const bufCanvas = bufferRef.current;
  if (!bufCanvas) return;

  if (bufCanvas.width !== bufW || bufCanvas.height !== bufH) {
    bufCanvas.width = bufW;
    bufCanvas.height = bufH;
  }

  const bCtx = bufCanvas.getContext('2d');
  if (!bCtx) return;

  bCtx.save();
  bCtx.setTransform(1, 0, 0, 1, 0, 0);
  bCtx.clearRect(0, 0, bufW, bufH);
  bCtx.scale(dpr, dpr);
  bCtx.translate(bleed + width * 0.5, bleed + height * 0.5);
  bCtx.scale(zoom, zoom);
  bCtx.translate(-camX, -camY);

  const supportsFilter = typeof bCtx.filter === 'string';
  if (supportsFilter) {
    bCtx.filter = `blur(${Math.round(blurPx * dpr)}px)`;
  }

  const nebulaZoomScale = Math.pow(0.45 / Math.max(0.02, zoom), 0.25);
  const baseNebulaPad = IDE_VISUALS.nebula.padding * 0.55 * nebulaZoomScale;
  const NEBULA_ANGLES = 12;

  for (let c = 0; c < communities.length; c++) {
    const comm = communities[c];
    const nodes = comm.nodes || [];
    if (nodes.length === 0) continue;

    const alphaWeight = comm.alpha ?? 1;
    if (alphaWeight <= 0.02) continue;

    const pts = [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (typeof n.x !== 'number' || typeof n.y !== 'number' || Number.isNaN(n.x) || Number.isNaN(n.y)) continue;
      const r = n.worldRadius || (n.nodeType === 'folder' ? 36 : n.nodeType === 'file' ? 18 : 10);
      const m = n.mergeProgress || 0;
      const padRadius = r * 1.35 + baseNebulaPad * (1 - m * 0.70);
      for (let a = 0; a < NEBULA_ANGLES; a++) {
        const theta = (a * Math.PI * 2) / NEBULA_ANGLES;
        pts.push([n.x + Math.cos(theta) * padRadius, n.y + Math.sin(theta) * padRadius]);
      }
    }

    const hull = pts.length >= 3 ? polygonHull(pts) : null;
    if (!hull || hull.length < 3) continue;

    const colorHex = comm.color || IDE_VISUALS.nebula.colors[c % IDE_VISUALS.nebula.colors.length].fill;
    const fillAlpha = (comm.fillAlpha ?? IDE_VISUALS.nebula.fillOpacity) * alphaWeight;
    const strokeAlpha = (comm.strokeAlpha ?? IDE_VISUALS.nebula.strokeOpacity) * alphaWeight;
    const strokeW = comm.strokeWidth ?? Math.max(12, IDE_VISUALS.nebula.strokeWidth * nebulaZoomScale);

    traceSmoothHull(bCtx, hull);
    bCtx.fillStyle = hexToRgba(colorHex, fillAlpha);
    bCtx.fill();
    bCtx.lineWidth = strokeW;
    bCtx.lineJoin = 'round';
    bCtx.lineCap = 'round';
    bCtx.strokeStyle = hexToRgba(colorHex, strokeAlpha);
    bCtx.stroke();

    if (!supportsFilter) {
      for (let pass = 1; pass <= 3; pass++) {
        bCtx.lineWidth = strokeW + pass * 28;
        bCtx.strokeStyle = hexToRgba(colorHex, strokeAlpha * (0.25 / pass));
        bCtx.stroke();
      }
    }
  }

  bCtx.restore();

  mainCtx.save();
  mainCtx.setTransform(1, 0, 0, 1, 0, 0);
  mainCtx.drawImage(
    bufCanvas,
    bleed * dpr,
    bleed * dpr,
    width * dpr,
    height * dpr,
    0,
    0,
    width * dpr,
    height * dpr
  );
  mainCtx.restore();
}

/**
 * Draws an edge conduit matching PixiSpatialEngine.jsx (globalLineScale = 2.5, dynamicZoomLineScale,
 * opacityNormal = 0.45, opacityDimmed = 0.04, with bridge photons on network_bridge).
 */
export function drawIdeEdge(
  ctx,
  sx,
  sy,
  tx,
  ty,
  type = 'hierarchy',
  { isHighlighted = false, isDimmed = false, zoom = 0.45, time = 0, showPhotons = true } = {}
) {
  const isCall = type === 'call';
  const isBridge = type === 'network_bridge';
  const isImport = type === 'import';

  const zoomLineRatio = 0.45 / Math.max(0.015, zoom);
  const dynamicZoomLineScale = zoom < 0.45
    ? Math.pow(zoomLineRatio, 0.68)
    : Math.pow(zoomLineRatio, 0.42);
  const edgeZoomBoost = 2.5 * dynamicZoomLineScale;
  const zoomAlphaBoost = zoom < 0.45 ? Math.min(1.45, Math.pow(zoomLineRatio, 0.22)) : 1.0;

  let color = IDE_VISUALS.edges.hierarchy;
  if (isCall) color = IDE_VISUALS.edges.call;
  else if (isImport) color = IDE_VISUALS.edges.import;
  else if (isBridge) color = IDE_VISUALS.edges.bridge;

  let alpha = Math.min(0.92, IDE_VISUALS.edges.opacityNormal * zoomAlphaBoost);
  let width = Math.max(0.35 / Math.max(0.01, zoom), 1.0 * edgeZoomBoost);

  if (isHighlighted) {
    color = isCall
      ? IDE_VISUALS.edges.callGlow
      : isBridge
        ? IDE_VISUALS.edges.bridgeGlow
        : isImport
          ? IDE_VISUALS.edges.importGlow
          : IDE_VISUALS.edges.hierarchyGlow;
    alpha = 1.0;
    width = Math.max(0.55 / Math.max(0.01, zoom), 1.0 * edgeZoomBoost);
  } else if (isDimmed) {
    alpha = IDE_VISUALS.edges.opacityDimmed;
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(Math.round(sx), Math.round(sy));
  ctx.lineTo(Math.round(tx), Math.round(ty));
  ctx.strokeStyle = hexToRgba(color, alpha);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();

  if (isBridge && showPhotons && !isDimmed) {
    const bridgeGlowWidth = Math.max(3.2, 4.0) * edgeZoomBoost;
    ctx.beginPath();
    ctx.moveTo(Math.round(sx), Math.round(sy));
    ctx.lineTo(Math.round(tx), Math.round(ty));
    ctx.strokeStyle = hexToRgba(IDE_VISUALS.edges.bridge, 0.18);
    ctx.lineWidth = bridgeGlowWidth;
    ctx.stroke();

    for (let pIdx = 0; pIdx < 2; pIdx++) {
      const photonT = ((time * 0.00105) + pIdx * 0.5) % 1.0;
      const px = sx + (tx - sx) * photonT;
      const py = sy + (ty - sy) * photonT;

      ctx.beginPath();
      ctx.arc(Math.round(px), Math.round(py), 2.8 * edgeZoomBoost, 0, Math.PI * 2);
      ctx.fillStyle = hexToRgba(IDE_VISUALS.edges.bridge, 0.35);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(Math.round(px), Math.round(py), 1.4 * edgeZoomBoost, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Draws a crisp flat orb & monospace label matching PixiSpatialEngine.jsx verbatim:
 * - Zero pulsing animations or idle outer rings on risk/normal orbs
 * - Exact tints: #e4ef61 (folder), #3b82f6 (file), #8b5cf6 (function), #f59e0b (med risk), #ef4444 (high risk)
 * - Exact hover (#60a5fa) & selection (#67e8f9 + static CAD reticle)
 */
export function drawIdeOrb(
  ctx,
  node,
  {
    isHovered = false,
    isSelected = false,
    isDimmed = false,
    showLabel = true,
    zoom = 0.45,
    colorOverride = null
  } = {}
) {
  const x = Math.round(node.x);
  const y = Math.round(node.y);
  const nodeType = node.nodeType || node.type || 'file';
  const isFolder = nodeType === 'folder';
  const isFile = nodeType === 'file';
  const r = node.worldRadius || (isFolder ? 36 : isFile ? 18 : 10);
  if (r <= 0.2) return;

  let fillColor = colorOverride || node.color;
  if (!fillColor) {
    fillColor = isFolder
      ? IDE_VISUALS.nodes.folder
      : isFile
        ? IDE_VISUALS.nodes.file
        : IDE_VISUALS.nodes.function;
    if (node.risk === 'high') fillColor = IDE_VISUALS.nodes.riskHigh;
    else if (node.risk === 'medium') fillColor = IDE_VISUALS.nodes.riskMedium;
  }

  if (isSelected) fillColor = IDE_VISUALS.nodes.selected;
  else if (isHovered) fillColor = IDE_VISUALS.nodes.hover;

  const baseAlpha = isSelected ? 1.0 : (isDimmed ? IDE_VISUALS.edges.opacityDimmed : 1.0);

  ctx.save();
  ctx.globalAlpha = baseAlpha;

  // Static clean selection CAD reticle ONLY when explicitly selected (no pulsing!)
  if (isSelected) {
    const zoomLineRatio = 0.45 / Math.max(0.015, zoom);
    const dynamicZoomLineScale = zoom < 0.45
      ? Math.pow(zoomLineRatio, 0.68)
      : Math.pow(zoomLineRatio, 0.42);
    const edgeZoomBoost = 2.5 * dynamicZoomLineScale;

    const innerR = r + 3.5 * edgeZoomBoost;
    ctx.beginPath();
    ctx.arc(x, y, innerR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.95)';
    ctx.lineWidth = 1.8 * edgeZoomBoost;
    ctx.stroke();

    const auraR = innerR + 4.5;
    ctx.beginPath();
    ctx.arc(x, y, auraR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(2, 132, 199, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(2, 132, 199, 0.35)';
    ctx.lineWidth = 1.0 * edgeZoomBoost;
    ctx.stroke();

    const tickGap = 2.0 * edgeZoomBoost;
    const tickLen = 4.0 * edgeZoomBoost;
    const tickR = auraR + tickGap;
    ctx.beginPath();
    ctx.moveTo(x, y - tickR);
    ctx.lineTo(x, y - tickR - tickLen);
    ctx.moveTo(x, y + tickR);
    ctx.lineTo(x, y + tickR + tickLen);
    ctx.moveTo(x - tickR, y);
    ctx.lineTo(x - tickR - tickLen, y);
    ctx.moveTo(x + tickR, y);
    ctx.lineTo(x + tickR + tickLen, y);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = 1.2 * edgeZoomBoost;
    ctx.stroke();
  }

  // Crisp flat solid vector orb (identical to PixiSpatialEngine Sprite disc)
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fillColor;
  ctx.fill();

  // Exact label scaling & visibility thresholds from PixiSpatialEngine.jsx:648-650, 961-964, 1403-1410
  const folderLabelZoom = 0.05;
  const fileLabelZoom = 0.25;
  const funcLabelZoom = 1.2;
  const zoomThreshold = isFolder ? folderLabelZoom : isFile ? fileLabelZoom : funcLabelZoom;
  const zoomAlpha = Math.max(0, Math.min(1, (zoom - zoomThreshold * 0.85) / Math.max(0.02, zoomThreshold * 0.25)));

  if (showLabel && node.label && (zoomAlpha > 0.01 || isSelected || isHovered)) {
    const zoomTextRatio = 0.70 / Math.max(0.02, zoom);
    const nodeLabelScale = zoom < 0.70
      ? Math.pow(zoomTextRatio, 0.66)
      : Math.pow(zoomTextRatio, 0.48);

    const fontSize = (isFolder ? 16 : isFile ? 12.5 : 11) * nodeLabelScale;
    const weight = isFolder ? 'bold' : isFile ? '600' : 'normal';

    ctx.font = `${weight} ${fontSize.toFixed(1)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.globalAlpha = baseAlpha * (isSelected || isHovered ? 1.0 : zoomAlpha);
    ctx.fillStyle = isFolder ? '#e2e8f0' : isFile ? '#cbd5e1' : '#94a3b8';
    ctx.fillText(node.label, x, y + r + 5 * nodeLabelScale);
  }

  ctx.restore();
}
