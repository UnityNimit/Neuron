// vscode-extension/webview/components/PhysicsSettingsDrawer.jsx
import React from 'react';
import { X, RotateCcw } from 'lucide-react';

export const FACTORY_SETTINGS = {
  spatialLineScale: 2.5,
  spatialSelectedLineWidth: 1.0,
  spatialBridgeLineWidth: 1.0,
  spatialPurpleLineWidth: 1.0,
  spatialFolderLabelZoom: 0.05,
  spatialFileLabelZoom: 0.25,
  spatialFuncLabelZoom: 1.2,
  spatialLod1Zoom: 0.35,
  spatialLod2Zoom: 0.07,
  spatialLod3Zoom: 0.03,
  spatialLod4Zoom: 0.001,
  spatialMinimap: true,
  physicsSimulation: true,
  physicsGravity: 0.008,
  physicsRepulsionFolder: -1800,
  physicsRepulsionFile: -600,
  physicsRepulsionFunction: -150,
  physicsMaxRepulsionDistance: 2600,
  physicsSpringMoonDistance: 45,
  physicsSpringPlanetDistance: 95,
  physicsSpringNeuralDistance: 180,
  physicsSpringBridgeDistance: 216,
  physicsSpringHierarchyStrength: 0.95,
  physicsSpringCallStrength: 0.25,
  physicsSpringBridgeStrength: 0.35,
  physicsCollisionFolder: 40,
  physicsCollisionFile: 22,
  physicsCollisionFunction: 12,
  physicsCollisionPadding: 10,
  physicsCollisionIterations: 2,
  physicsAlphaDecay: 0.012,
  physicsVelocityDecay: 0.54,
  physicsRestingAlpha: 0.018,
  physicsDraggingAlpha: 0.25,
  physicsSpawnFileSpeed: 6.5,
  physicsSpawnFuncSpeed: 3.5
};

export default function PhysicsSettingsDrawer({
  isOpen,
  onClose,
  settings,
  onUpdateSetting,
  onResetDefaults
}) {
  if (!isOpen) return null;

  return (
    <div
      className="floating-drawer glass-drawer flex flex-col font-sans select-none"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Drawer Header */}
      <div className="h-12 px-4 border-b border-slate-700/60 flex items-center justify-between shrink-0">
        <span className="font-mono text-[12px] font-semibold text-slate-200 tracking-wide uppercase">
          Physics & Spatial Laws
        </span>
        <div className="flex items-center gap-1">
          <button
            onClick={onResetDefaults}
            title="Reset to Factory Defaults"
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw size={14} />
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Drawer Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-4 text-[11px] font-mono">
        {/* Visual Line Scale */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[10px] uppercase font-semibold text-cyan-400 tracking-wider">
            Connecting Line Scale
          </span>
          <div className="flex items-center justify-between text-slate-300">
            <span>Global Line Width</span>
            <span className="text-blue-400">{settings?.spatialLineScale ?? 2.5}x</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={6.0}
            step={0.1}
            value={settings?.spatialLineScale ?? 2.5}
            onChange={(e) => onUpdateSetting('spatialLineScale', parseFloat(e.target.value))}
          />
        </div>

        {/* Gravitational Centering */}
        <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-800">
          <span className="text-[10px] uppercase font-semibold text-cyan-400 tracking-wider">
            Gravitational Centering
          </span>
          <div className="flex items-center justify-between text-slate-300">
            <span>Centering Gravity Pull</span>
            <span className="text-blue-400">{settings?.physicsGravity ?? 0.008}</span>
          </div>
          <input
            type="range"
            min={0.0}
            max={0.05}
            step={0.001}
            value={settings?.physicsGravity ?? 0.008}
            onChange={(e) => onUpdateSetting('physicsGravity', parseFloat(e.target.value))}
          />
        </div>

        {/* Many-Body Repulsion Forces */}
        <div className="flex flex-col gap-2.5 pt-2 border-t border-slate-800">
          <span className="text-[10px] uppercase font-semibold text-cyan-400 tracking-wider">
            Many-Body Repulsion (Push Forces)
          </span>

          {/* Folder Sun Repulsion */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-slate-300">
              <span>Folder Sun Push</span>
              <span className="text-yellow-400">{settings?.physicsRepulsionFolder ?? -1800}</span>
            </div>
            <input
              type="range"
              min={-6000}
              max={-200}
              step={50}
              value={settings?.physicsRepulsionFolder ?? -1800}
              onChange={(e) => onUpdateSetting('physicsRepulsionFolder', parseFloat(e.target.value))}
            />
          </div>

          {/* File Planet Repulsion */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-slate-300">
              <span>File Planet Push</span>
              <span className="text-blue-400">{settings?.physicsRepulsionFile ?? -600}</span>
            </div>
            <input
              type="range"
              min={-3000}
              max={-50}
              step={25}
              value={settings?.physicsRepulsionFile ?? -600}
              onChange={(e) => onUpdateSetting('physicsRepulsionFile', parseFloat(e.target.value))}
            />
          </div>

          {/* Function Moon Repulsion */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-slate-300">
              <span>Function Moon Push</span>
              <span className="text-purple-400">{settings?.physicsRepulsionFunction ?? -150}</span>
            </div>
            <input
              type="range"
              min={-800}
              max={-10}
              step={10}
              value={settings?.physicsRepulsionFunction ?? -150}
              onChange={(e) => onUpdateSetting('physicsRepulsionFunction', parseFloat(e.target.value))}
            />
          </div>
        </div>

        {/* Spring Orbit Distances */}
        <div className="flex flex-col gap-2.5 pt-2 border-t border-slate-800">
          <span className="text-[10px] uppercase font-semibold text-cyan-400 tracking-wider">
            Spring Orbit Distances
          </span>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-slate-300">
              <span>Moon Orbit Distance</span>
              <span className="text-slate-400">{settings?.physicsSpringMoonDistance ?? 45} px</span>
            </div>
            <input
              type="range"
              min={15}
              max={200}
              step={1}
              value={settings?.physicsSpringMoonDistance ?? 45}
              onChange={(e) => onUpdateSetting('physicsSpringMoonDistance', parseFloat(e.target.value))}
            />
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-slate-300">
              <span>Planet Orbit Distance</span>
              <span className="text-slate-400">{settings?.physicsSpringPlanetDistance ?? 95} px</span>
            </div>
            <input
              type="range"
              min={30}
              max={350}
              step={5}
              value={settings?.physicsSpringPlanetDistance ?? 95}
              onChange={(e) => onUpdateSetting('physicsSpringPlanetDistance', parseFloat(e.target.value))}
            />
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-slate-300">
              <span>Neural Call Distance</span>
              <span className="text-purple-400">{settings?.physicsSpringNeuralDistance ?? 180} px</span>
            </div>
            <input
              type="range"
              min={40}
              max={500}
              step={5}
              value={settings?.physicsSpringNeuralDistance ?? 180}
              onChange={(e) => onUpdateSetting('physicsSpringNeuralDistance', parseFloat(e.target.value))}
            />
          </div>
        </div>

        {/* Spring Tensions */}
        <div className="flex flex-col gap-2.5 pt-2 border-t border-slate-800">
          <span className="text-[10px] uppercase font-semibold text-cyan-400 tracking-wider">
            Spring Elasticity
          </span>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-slate-300">
              <span>Hierarchy Spring Tension</span>
              <span className="text-slate-400">{settings?.physicsSpringHierarchyStrength ?? 0.95}</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1.0}
              step={0.01}
              value={settings?.physicsSpringHierarchyStrength ?? 0.95}
              onChange={(e) => onUpdateSetting('physicsSpringHierarchyStrength', parseFloat(e.target.value))}
            />
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-slate-300">
              <span>Call Spring Tension</span>
              <span className="text-purple-400">{settings?.physicsSpringCallStrength ?? 0.25}</span>
            </div>
            <input
              type="range"
              min={0.01}
              max={1.0}
              step={0.01}
              value={settings?.physicsSpringCallStrength ?? 0.25}
              onChange={(e) => onUpdateSetting('physicsSpringCallStrength', parseFloat(e.target.value))}
            />
          </div>
        </div>

        {/* Level of Detail Breakpoints */}
        <div className="flex flex-col gap-2.5 pt-2 border-t border-slate-800">
          <span className="text-[10px] uppercase font-semibold text-cyan-400 tracking-wider">
            LOD Semantic Zoom Breakpoints
          </span>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-slate-300">
              <span>LOD 1 (Micro / Functions)</span>
              <span className="text-slate-400">{settings?.spatialLod1Zoom ?? 0.35}</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1.5}
              step={0.01}
              value={settings?.spatialLod1Zoom ?? 0.35}
              onChange={(e) => onUpdateSetting('spatialLod1Zoom', parseFloat(e.target.value))}
            />
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-slate-300">
              <span>LOD 2 (Meso / Files)</span>
              <span className="text-slate-400">{settings?.spatialLod2Zoom ?? 0.07}</span>
            </div>
            <input
              type="range"
              min={0.01}
              max={0.5}
              step={0.005}
              value={settings?.spatialLod2Zoom ?? 0.07}
              onChange={(e) => onUpdateSetting('spatialLod2Zoom', parseFloat(e.target.value))}
            />
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-slate-300">
              <span>LOD 3 (Macro / Folders)</span>
              <span className="text-slate-400">{settings?.spatialLod3Zoom ?? 0.03}</span>
            </div>
            <input
              type="range"
              min={0.005}
              max={0.2}
              step={0.001}
              value={settings?.spatialLod3Zoom ?? 0.03}
              onChange={(e) => onUpdateSetting('spatialLod3Zoom', parseFloat(e.target.value))}
            />
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-slate-300">
              <span>LOD 4 (Cosmic Clusters)</span>
              <span className="text-slate-400">{settings?.spatialLod4Zoom ?? 0.001}</span>
            </div>
            <input
              type="range"
              min={0.0005}
              max={0.05}
              step={0.0005}
              value={settings?.spatialLod4Zoom ?? 0.001}
              onChange={(e) => onUpdateSetting('spatialLod4Zoom', parseFloat(e.target.value))}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
