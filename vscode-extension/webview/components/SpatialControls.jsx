// vscode-extension/webview/components/SpatialControls.jsx
import React from 'react';
import { Search, RotateCcw, Target, Sliders, Layers } from 'lucide-react';

export default function SpatialControls({
  searchQuery,
  onSearchChange,
  stats,
  onCenter,
  onRefresh,
  onToggleSettings,
  isSettingsOpen
}) {
  return (
    <div className="floating-controls pointer-events-none">
      {/* Left: Search Bar & Symbol Jump */}
      <div className="flex items-center gap-2 pointer-events-auto">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg glass-panel border border-slate-700/60 shadow-lg focus-within:border-blue-500/80 transition-colors">
          <Search size={14} className="text-slate-400" />
          <input
            type="text"
            placeholder="Search celestial symbols..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="bg-transparent text-[12px] font-mono outline-none text-slate-200 placeholder-slate-500 w-36 focus:w-48 transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              className="text-[10px] text-slate-500 hover:text-slate-300 font-mono px-1 cursor-pointer"
            >
              clear
            </button>
          )}
        </div>
      </div>

      {/* Middle: Architectural Stats Badge */}
      <div className="hidden md:flex items-center gap-3 px-3.5 py-1.5 rounded-lg glass-panel border border-slate-700/60 text-[11px] font-mono text-slate-400 pointer-events-auto shadow-lg">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-yellow-400"></span>
          <span>{stats?.totalFiles || 0} Files</span>
        </div>
        <span className="text-slate-700">|</span>
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
          <span>{stats?.totalFunctions || 0} Functions</span>
        </div>
        <span className="text-slate-700">|</span>
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
          <span>{stats?.totalEdges || 0} Conduits</span>
        </div>
      </div>

      {/* Right: Action Buttons */}
      <div className="flex items-center gap-2 pointer-events-auto">
        {/* Center Camera */}
        <button
          onClick={onCenter}
          title="Center View"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg glass-panel hover:bg-slate-800/80 text-slate-300 hover:text-white border border-slate-700/60 text-[11px] font-mono transition-colors shadow-lg cursor-pointer"
        >
          <Target size={13} className="text-blue-400" />
          <span className="hidden sm:inline">Center</span>
        </button>

        {/* Refresh Graph */}
        <button
          onClick={onRefresh}
          title="Re-scan Workspace AST"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg glass-panel hover:bg-slate-800/80 text-slate-300 hover:text-white border border-slate-700/60 text-[11px] font-mono transition-colors shadow-lg cursor-pointer"
        >
          <RotateCcw size={13} className="text-green-400" />
          <span className="hidden sm:inline">Refresh</span>
        </button>

        {/* Physics & Settings Drawer Toggle */}
        <button
          onClick={onToggleSettings}
          title="Physics & Visual Settings"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg glass-panel text-[11px] font-mono transition-colors shadow-lg cursor-pointer border ${
            isSettingsOpen
              ? 'bg-blue-600/30 border-blue-500 text-white'
              : 'hover:bg-slate-800/80 text-slate-300 hover:text-white border-slate-700/60'
          }`}
        >
          <Sliders size={13} className="text-cyan-400" />
          <span>Physics</span>
        </button>
      </div>
    </div>
  );
}
