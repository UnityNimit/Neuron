// vscode-extension/webview/components/SpatialControls.jsx
import React from 'react';
import { Search, RotateCcw, Target, Sliders } from 'lucide-react';

export default function SpatialControls({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  stats,
  onCenter,
  onRefresh,
  onToggleSettings,
  isSettingsOpen,
  calcState
}) {
  return (
    <div
      className="h-8 shrink-0 border-b px-4 flex items-center justify-between gap-4 text-[11px] font-mono select-none z-20"
      style={{
        backgroundColor: '#121314',
        borderColor: '#242628',
        color: '#94a3b8'
      }}
    >
      {/* Left: Exact Original IDE Legend Strip */}
      <div className="flex items-center gap-4 overflow-x-auto [&::-webkit-scrollbar]:hidden min-w-0 pl-0.5 pr-2">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#e4ef61' }} />
          <span className="text-[#64748b]">Folder</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#3b82f6' }} />
          <span className="text-[#64748b]">File</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#8b5cf6' }} />
          <span className="text-[#64748b]">Function</span>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 shrink-0">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#f59e0b' }} />
          <span className="text-[#64748b]">Medium Risk</span>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 shrink-0">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#ef4444' }} />
          <span className="text-[#64748b]">High Risk</span>
        </div>
        <div className="hidden md:flex items-center gap-1.5 shrink-0">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: '#9f00ad' }} />
          <span className="text-[#64748b]">Call Edge</span>
        </div>
      </div>

      {/* Right: Super Minimal Inline Controls & Live Calculation Indicator */}
      <div className="flex items-center gap-2 shrink-0">
        {calcState?.active && (
          <span className="neuron-loading-text mr-1 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#3b82f6] animate-pulse" />
            <span>{Math.min(99, Math.max(1, Math.round(calcState.progress || 0)))}%</span>
          </span>
        )}

        <div
          className="hidden sm:flex items-center gap-1.5 px-2 h-5 border text-[10px]"
          style={{
            backgroundColor: '#161719',
            borderColor: '#242628'
          }}
        >
          <Search size={11} className="text-[#64748b]" />
          <input
            type="text"
            placeholder="Search symbol..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onSearchSubmit?.();
              } else if (e.key === 'Escape') {
                onSearchChange('');
              }
            }}
            className="bg-transparent text-[10px] font-mono outline-none text-[#e2e8f0] placeholder-[#64748b] w-24 focus:w-36 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="text-[9px] text-[#64748b] hover:text-[#f8fafc] px-0.5 cursor-pointer"
            >
              x
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onCenter}
          title="Center View"
          className="h-6 px-2 flex items-center gap-1.5 text-[10px] text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#222426] transition-colors cursor-pointer"
        >
          <Target size={11} />
          <span className="hidden lg:inline">Center</span>
        </button>

        <button
          type="button"
          onClick={onRefresh}
          title="Re-scan Workspace AST"
          className="h-6 px-2 flex items-center gap-1.5 text-[10px] text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#222426] transition-colors cursor-pointer"
        >
          <RotateCcw size={11} />
          <span className="hidden lg:inline">Refresh</span>
        </button>

        <button
          type="button"
          onClick={onToggleSettings}
          title="Physics & Spatial Settings"
          className={`h-6 px-2 flex items-center gap-1.5 text-[10px] transition-colors cursor-pointer ${
            isSettingsOpen
              ? 'bg-[#222426] text-[#3b82f6]'
              : 'text-[#94a3b8] hover:text-[#f8fafc] hover:bg-[#222426]'
          }`}
        >
          <Sliders size={11} />
          <span className="hidden md:inline">Physics</span>
        </button>
      </div>
    </div>
  );
}
