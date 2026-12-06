import {
  forceSimulation as d3ForceSimulation,
  forceLink as d3ForceLink,
  forceManyBody as d3ForceManyBody,
  forceCollide as d3ForceCollide,
  forceX as d3ForceX,
  forceY as d3ForceY
} from 'd3-force';

export const forceSimulation = d3ForceSimulation;
export const forceLink = d3ForceLink;
export const forceManyBody = d3ForceManyBody;
export const forceCollide = d3ForceCollide;
export const forceX = d3ForceX;
export const forceY = d3ForceY;

/**
 * Exact Desktop IDE physics constants from:
 * - frontend/src/config/engineConfig.js
 * - frontend/src/hooks/usePhysicsEngine.js
 */
export const IDE_PHYSICS_CONFIG = {
  GRAVITY_PULL: 0.008,
  REPULSION: {
    folder: -1800,
    file: -600,
    function: -150
  },
  MAX_REPULSION_DISTANCE: 2600,
  SPRING_DISTANCE: {
    moonOrbit: 45,
    planetOrbit: 95,
    neuralCall: 180,
    networkBridge: 216
  },
  SPRING_STRENGTH: {
    hierarchy: 0.95,
    neural: 0.25,
    networkBridge: 0.35
  },
  COLLISION_RADIUS: {
    folder: 40,
    file: 22,
    function: 12
  },
  COLLISION_PADDING: 10,
  COLLISION_ITERATIONS: 2,
  ALPHA_DECAY: 0.012,
  VELOCITY_DECAY: 0.54,
  RESTING_ALPHA: 0.018,
  DRAGGING_ALPHA: 0.25
};

export function getIdeBaseWorldRadius(nodeType) {
  if (nodeType === 'folder') return 36;
  if (nodeType === 'file') return 18;
  return 10;
}

/**
 * Creates a real d3-force simulation matching frontend/src/hooks/usePhysicsEngine.js line-for-line.
 */
export function createIdePhysicsSimulation(
  nodes = [],
  links = [],
  {
    repulseStrength = 1.5,
    gravityPull = IDE_PHYSICS_CONFIG.GRAVITY_PULL,
    restingAlpha = IDE_PHYSICS_CONFIG.RESTING_ALPHA,
    initialTicks = 0
  } = {}
) {
  const linkForce = d3ForceLink(links)
    .id((d) => d.id)
    .distance((link) => {
      const src = typeof link.source === 'object' ? link.source : null;
      const tgt = typeof link.target === 'object' ? link.target : null;
      const srcType = src?.nodeType || src?.type;
      const tgtType = tgt?.nodeType || tgt?.type;

      const srcBaseR = srcType === 'folder' ? 44 : srcType === 'file' ? 26 : 14;
      const tgtBaseR = tgtType === 'folder' ? 44 : tgtType === 'file' ? 26 : 14;
      const srcExtraR = Math.max(0, (src?.worldRadius || srcBaseR) - srcBaseR);
      const tgtExtraR = Math.max(0, (tgt?.worldRadius || tgtBaseR) - tgtBaseR);
      const repulse = src?.repulseStrength ?? repulseStrength;
      const extraSpacing = (srcExtraR + tgtExtraR) * 1.2 * repulse;

      if (link.type === 'hierarchy' || !link.type) {
        const baseDist = tgtType === 'function'
          ? IDE_PHYSICS_CONFIG.SPRING_DISTANCE.moonOrbit
          : IDE_PHYSICS_CONFIG.SPRING_DISTANCE.planetOrbit;
        return baseDist + extraSpacing;
      }
      if (link.type === 'network_bridge') {
        return IDE_PHYSICS_CONFIG.SPRING_DISTANCE.networkBridge + extraSpacing;
      }
      return IDE_PHYSICS_CONFIG.SPRING_DISTANCE.neuralCall + extraSpacing;
    })
    .strength((link) => {
      if (link.type === 'hierarchy' || !link.type) return IDE_PHYSICS_CONFIG.SPRING_STRENGTH.hierarchy;
      if (link.type === 'network_bridge') return IDE_PHYSICS_CONFIG.SPRING_STRENGTH.networkBridge;
      return IDE_PHYSICS_CONFIG.SPRING_STRENGTH.neural;
    });

  const chargeForce = d3ForceManyBody()
    .strength((d) => {
      const m = d.mergeProgress || 0;
      if (m > 0.75) return 0;
      const nodeType = d.nodeType || d.type || 'function';
      const base = nodeType === 'folder'
        ? IDE_PHYSICS_CONFIG.REPULSION.folder
        : nodeType === 'file'
          ? IDE_PHYSICS_CONFIG.REPULSION.file
          : IDE_PHYSICS_CONFIG.REPULSION.function;
      const mass = Math.max(0, d.absorbedMass || 0);
      const repulse = d.repulseStrength ?? repulseStrength;
      const mergedBoost = mass > 0.05 ? (1 + Math.min(4.0, Math.pow(mass, 0.52) * 0.45 * repulse)) : 1.0;
      return base * mergedBoost * (1 - m * 0.9);
    })
    .distanceMax(IDE_PHYSICS_CONFIG.MAX_REPULSION_DISTANCE);

  const collideForce = d3ForceCollide()
    .radius((d) => {
      const m = d.mergeProgress || 0;
      if (m > 0.65) return 0;
      const nodeType = d.nodeType || d.type || 'function';
      const base = nodeType === 'folder'
        ? IDE_PHYSICS_CONFIG.COLLISION_RADIUS.folder
        : nodeType === 'file'
          ? IDE_PHYSICS_CONFIG.COLLISION_RADIUS.file
          : IDE_PHYSICS_CONFIG.COLLISION_RADIUS.function;
      const extraR = Math.max(0, (d.worldRadius || base) - base);
      const repulse = d.repulseStrength ?? repulseStrength;
      return (base + IDE_PHYSICS_CONFIG.COLLISION_PADDING + extraR * (1.15 * repulse)) * (1 - m * 0.85);
    })
    .iterations(IDE_PHYSICS_CONFIG.COLLISION_ITERATIONS);

  const simulation = d3ForceSimulation(nodes)
    .force('link', linkForce)
    .force('charge', chargeForce)
    .force('x', d3ForceX(0).strength(gravityPull))
    .force('y', d3ForceY(0).strength(gravityPull))
    .force('collide', collideForce)
    .alphaDecay(IDE_PHYSICS_CONFIG.ALPHA_DECAY)
    .velocityDecay(IDE_PHYSICS_CONFIG.VELOCITY_DECAY);

  if (initialTicks > 0) {
    simulation.tick(initialTicks);
  }
  simulation.alphaTarget(restingAlpha);

  return { simulation, linkForce, chargeForce, collideForce };
}
