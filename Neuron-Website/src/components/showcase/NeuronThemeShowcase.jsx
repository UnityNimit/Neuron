import { useState, useEffect, useRef } from 'react';
import {
  Files, GitBranch, Brain, Settings, User,
  Folder, FileCode2, ChevronDown, Minus, Square, X, Bell,
  Search, Plus, Columns2, Rows2, Play, TerminalSquare, Trash2
} from 'lucide-react';
import NeuronLogo from '../common/NeuronLogo';
import { ScrollWriteHeading } from '../ScrollReveal';

// The 5 official themes directly from frontend/src/config/themeConfig.js
const THEMES = [
  {
    id: 'black',
    name: 'Obsidian Black',
    circleColor: '#121212',
    circleBorder: '#4b5563',
    primary: '#121212',
    secondary: '#191a1b',
    background: '#121314',
    border: '#242628',
    accent: '#3b82f6',
    text: '#e2e8f0',
    textMuted: '#64748b',
    folderColor: '#dcb67a',
    isDark: true
  },
  {
    id: 'white',
    name: 'Alabaster White',
    circleColor: '#ffffff',
    circleBorder: '#cbd5e1',
    primary: '#e8eaed',
    secondary: '#f1f3f4',
    background: '#ffffff',
    border: '#dadce0',
    accent: '#2563eb',
    text: '#1f2937',
    textMuted: '#6b7280',
    folderColor: '#b45309',
    isDark: false
  },
  {
    id: 'pink',
    name: 'Sakura Rose',
    circleColor: '#f472b6',
    circleBorder: '#fb7185',
    primary: '#1e111a',
    secondary: '#271622',
    background: '#180c14',
    border: '#3c1e33',
    accent: '#ec4899',
    text: '#fce7f3',
    textMuted: '#9d6a89',
    folderColor: '#f472b6',
    isDark: true
  },
  {
    id: 'galaxy',
    name: 'Galaxy Dark Blue',
    circleColor: '#0e172a',
    circleBorder: '#38bdf8',
    primary: '#090d16',
    secondary: '#0e1422',
    background: '#080b12',
    border: '#1c2842',
    accent: '#38bdf8',
    text: '#cbd5e1',
    textMuted: '#506689',
    folderColor: '#38bdf8',
    isDark: true
  },
  {
    id: 'rosewater',
    name: 'Sakura Mist',
    circleColor: '#fce7ec',
    circleBorder: '#db2777',
    primary: '#fdf2f4',
    secondary: '#fff1f4',
    background: '#ffffff',
    border: '#f4d3dc',
    accent: '#db2777',
    text: '#36222e',
    textMuted: '#967285',
    folderColor: '#db2777',
    isDark: false
  }
];

// File row with theme-aware hover color and git letter
function ShowcaseFileItem({ activeTheme, iconColor, name, gitBadge }) {
  const [hovered, setHovered] = useState(false);
  const hoverColor = activeTheme.isDark ? '#ffffff' : activeTheme.accent;

  return (
    <div
      className="h-[22px] px-1.5 rounded-sm flex items-center justify-between gap-1.5 transition-colors cursor-pointer select-none"
      style={{
        color: hovered ? hoverColor : activeTheme.textMuted,
        backgroundColor: hovered ? (activeTheme.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)') : 'transparent',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="flex items-center gap-1.5 truncate">
        <FileCode2 size={12} className={`${iconColor} shrink-0`} />
        <span className="truncate">{name}</span>
      </div>
      {gitBadge && (
        <span
          className="text-[9px] font-bold shrink-0"
          style={{ color: gitBadge === 'M' ? '#fb923c' : '#34d399' }}
        >
          {gitBadge}
        </span>
      )}
    </div>
  );
}

// Activity bar icon with frameless button styling matching ActivityBar.jsx
function ShowcaseActivityIcon({ activeTheme, icon: Icon, size = 16, active = false }) {
  const [hovered, setHovered] = useState(false);
  const hoverColor = activeTheme.isDark ? '#ffffff' : activeTheme.accent;

  return (
    <div
      className="neuron-activity-btn transition-colors cursor-pointer"
      style={{
        color: active ? activeTheme.accent : hovered ? hoverColor : activeTheme.textMuted,
        opacity: active || hovered ? 1 : 0.72,
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <Icon size={size} className="neuron-activity-icon" strokeWidth={1.75} />
    </div>
  );
}

export default function NeuronThemeShowcase() {
  const [activeThemeIndex, setActiveThemeIndex] = useState(0); // Starts on Sakura Rose matching screenshot
  const [userInterrupted, setUserInterrupted] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    if (userInterrupted) return;

    timerRef.current = setInterval(() => {
      setActiveThemeIndex(prev => (prev + 1) % THEMES.length);
    }, 3800);

    return () => clearInterval(timerRef.current);
  }, [userInterrupted]);

  const activeTheme = THEMES[activeThemeIndex];

  const handleSelectTheme = (index) => {
    setUserInterrupted(true);
    setActiveThemeIndex(index);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  return (
    <section className="mb-24 sm:mb-28 w-full">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        
        {/* ========================================================================= */}
        {/* LEFT COLUMN: Authentic IDE Frame Replicating media_1789740052941.png      */}
        {/* ========================================================================= */}
        <div className="lg:col-span-7 order-2 lg:order-1">
          <div 
            className="rounded-2xl border transition-all duration-700 shadow-2xl relative overflow-hidden flex flex-col font-sans select-none"
            style={{ 
              backgroundColor: activeTheme.background,
              borderColor: activeTheme.border,
              boxShadow: `0 25px 60px -15px ${activeTheme.isDark ? 'rgba(0,0,0,0.8)' : 'rgba(0,0,0,0.12)'}`
            }}
          >
            {/* TopBar matching latest TopBar.jsx v1.2.0 */}
            <div
              className="h-9 border-b flex items-center justify-between pl-2.5 text-[11px] font-mono shrink-0 select-none transition-colors duration-700"
              style={{
                backgroundColor: activeTheme.primary,
                borderColor: activeTheme.border,
                color: activeTheme.textMuted,
              }}
            >
              {/* Left: NeuronLogo + Menus */}
              <div className="flex items-center gap-2 shrink-0">
                <NeuronLogo size={15} color={activeTheme.accent} />
                <div className="flex items-center gap-2 text-[11px] font-sans">
                  <span className="font-semibold" style={{ color: activeTheme.text }}>Neuron</span>
                  <span className="opacity-25">|</span>
                  <span className="cursor-pointer hover:opacity-100 hidden sm:inline">File</span>
                  <span className="cursor-pointer hover:opacity-100 hidden sm:inline">Edit</span>
                  <span className="cursor-pointer hover:opacity-100 hidden sm:inline">Layout</span>
                  <span className="cursor-pointer hover:opacity-100 hidden sm:inline">Help</span>
                </div>
              </div>

              {/* Center: Search Command Palette Pill */}
              <div
                className="hidden md:flex items-center justify-between gap-4 px-2.5 h-[22px] w-48 rounded border text-[10px] font-sans opacity-80"
                style={{
                  backgroundColor: activeTheme.secondary,
                  borderColor: activeTheme.border,
                  color: activeTheme.textMuted,
                }}
              >
                <span className="flex items-center gap-1.5">
                  <Search size={10} />
                  <span>Search</span>
                </span>
                <span className="text-[9px] font-mono opacity-75">Ctrl K</span>
              </div>

              {/* Right: Layout Icons + Full-Height Window Controls */}
              <div className="flex items-center h-full shrink-0" style={{ color: activeTheme.textMuted }}>
                <div className="flex items-center gap-1.5 pr-2">
                  <Plus size={12} className="opacity-70" />
                  <Columns2 size={11} className="opacity-70" />
                  <Rows2 size={11} className="opacity-70" />
                </div>
                <div className="h-full flex items-center">
                  <span className="w-8 h-full flex items-center justify-center opacity-70">
                    <Minus size={11} />
                  </span>
                  <span className="w-8 h-full flex items-center justify-center opacity-70">
                    <Square size={9} />
                  </span>
                  <span className="w-8 h-full flex items-center justify-center opacity-70">
                    <X size={11} />
                  </span>
                </div>
              </div>
            </div>

            {/* Main Area: ActivityBar + Explorer + Center Code Viewport */}
            <div className="flex flex-1 min-h-[380px] sm:min-h-[420px] relative">
              
              {/* Left ActivityBar (frameless icons + Brain AI icon) */}
              <div
                className="w-10 border-r flex flex-col justify-between py-2.5 items-center shrink-0 transition-colors duration-700"
                style={{
                  backgroundColor: activeTheme.secondary,
                  borderColor: activeTheme.border,
                }}
              >
                <div className="flex flex-col items-center gap-1.5">
                  <ShowcaseActivityIcon activeTheme={activeTheme} icon={Files} size={16} active />
                  <ShowcaseActivityIcon activeTheme={activeTheme} icon={GitBranch} size={15} />
                  <ShowcaseActivityIcon activeTheme={activeTheme} icon={Brain} size={15} />
                </div>

                <div className="flex flex-col items-center gap-2 relative">
                  <ShowcaseActivityIcon activeTheme={activeTheme} icon={Settings} size={15} />
                  <ShowcaseActivityIcon activeTheme={activeTheme} icon={User} size={15} />
                </div>
              </div>

              {/* Explorer Sidebar with Mixed-case Root & Interactive Theme Pill */}
              <div
                className="w-40 sm:w-44 border-r flex flex-col justify-between p-2 font-mono text-[11px] transition-colors duration-700 shrink-0"
                style={{
                  backgroundColor: activeTheme.secondary,
                  borderColor: activeTheme.border,
                  color: activeTheme.text,
                }}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10px] font-sans tracking-wide px-1 pb-1.5" style={{ color: activeTheme.textMuted }}>
                    <span>Explorer</span>
                  </div>

                  {/* Mixed-case Root Folder matching Sidebar.jsx */}
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold px-1 py-0.5" style={{ color: activeTheme.text }}>
                    <ChevronDown size={11} />
                    <Folder size={12} style={{ color: activeTheme.folderColor }} />
                    <span>Neuron</span>
                  </div>

                  {/* Folder: backend */}
                  <div className="pl-2 pt-0.5 space-y-0.5 text-[11px]">
                    <div className="flex items-center gap-1.5 font-medium px-1 h-[22px]" style={{ color: activeTheme.folderColor }}>
                      <Folder size={12} style={{ color: activeTheme.folderColor }} />
                      <span>backend</span>
                    </div>
                    <div className="ml-2 pl-2 border-l space-y-0.5" style={{ borderColor: activeTheme.border }}>
                      <ShowcaseFileItem activeTheme={activeTheme} iconColor="text-[#3b82f6]" name="parser.py" gitBadge="M" />
                      <ShowcaseFileItem activeTheme={activeTheme} iconColor="text-[#f59e0b]" name="server.py" />
                    </div>
                  </div>

                  {/* Folder: frontend */}
                  <div className="pl-2 pt-0.5 space-y-0.5 text-[11px]">
                    <div className="flex items-center gap-1.5 font-medium px-1 h-[22px]" style={{ color: activeTheme.folderColor }}>
                      <Folder size={12} style={{ color: activeTheme.folderColor }} />
                      <span>frontend</span>
                    </div>
                    <div className="ml-2 pl-2 border-l space-y-0.5" style={{ borderColor: activeTheme.border }}>
                      <ShowcaseFileItem activeTheme={activeTheme} iconColor="text-[#3b82f6]" name="App.jsx" gitBadge="M" />
                      <ShowcaseFileItem activeTheme={activeTheme} iconColor="text-[#8b5cf6]" name="usePhysics.js" gitBadge="U" />
                    </div>
                  </div>
                </div>

                {/* FLOATING THEME PILL (Clickable 5 IDE themes) */}
                <div
                  className="p-1.5 rounded-full border flex items-center justify-between gap-1 shadow-xl backdrop-blur-md transition-all duration-500 mt-2"
                  style={{
                    backgroundColor: activeTheme.primary,
                    borderColor: activeTheme.border,
                  }}
                >
                  {THEMES.map((th, idx) => {
                    const isActive = activeThemeIndex === idx;
                    return (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => handleSelectTheme(idx)}
                        className={`w-5 h-5 rounded-full transition-all duration-200 cursor-pointer flex items-center justify-center relative ${
                          isActive ? 'scale-110' : 'opacity-70 hover:opacity-100'
                        }`}
                        style={{
                          backgroundColor: th.circleColor,
                          border: `1.5px solid ${th.circleBorder}`,
                        }}
                        title={th.name}
                      >
                        {isActive && (
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: th.accent }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Center Canvas Viewport */}
              <div
                className="flex-1 flex flex-col justify-between relative overflow-hidden transition-colors duration-700"
                style={{ backgroundColor: activeTheme.background }}
              >
                {/* Square Connected Document Tab Header matching PaneHeader.jsx (.neuron-tab-card-active) */}
                <div
                  className="h-8 border-b flex items-center justify-between pr-2.5 text-[11px] font-sans transition-colors duration-700 shrink-0"
                  style={{
                    backgroundColor: activeTheme.secondary,
                    borderColor: activeTheme.border,
                  }}
                >
                  <div className="flex items-center h-full">
                    <div
                      className="h-full px-3 border-r flex items-center gap-1.5 font-medium"
                      style={{
                        color: activeTheme.text,
                        borderColor: activeTheme.border,
                        backgroundColor: activeTheme.background,
                      }}
                    >
                      <FileCode2 size={12} style={{ color: activeTheme.accent }} />
                      <span>App.jsx</span>
                      <X size={10} className="ml-1 opacity-50" />
                    </div>
                  </div>

                  <div className="flex items-center gap-2" style={{ color: activeTheme.textMuted }}>
                    <Play size={11} className="opacity-70" />
                    <TerminalSquare size={11} className="opacity-70" />
                  </div>
                </div>

                {/* Subtle Monaco Breadcrumb Strip */}
                <div
                  className="px-4 py-1 text-[10px] font-mono border-b flex items-center gap-1 opacity-75 transition-colors duration-700 shrink-0"
                  style={{
                    backgroundColor: activeTheme.background,
                    borderColor: activeTheme.border,
                    color: activeTheme.textMuted,
                  }}
                >
                  <span>frontend</span>
                  <span>›</span>
                  <span>src</span>
                  <span>›</span>
                  <span style={{ color: activeTheme.text }}>App.jsx</span>
                </div>

                {/* THEME-ADAPTIVE CODE EDITOR VIEWPORT */}
                <div 
                  className="flex-1 p-4 font-mono text-xs leading-relaxed overflow-hidden select-none flex flex-col justify-start transition-colors duration-700"
                  style={{ backgroundColor: activeTheme.background }}
                >
                  <pre className="whitespace-pre overflow-hidden space-y-0.5">
                    {[
                      { num: 1, text: "import React, { useEffect, useRef } from 'react';", type: 'import' },
                      { num: 2, text: "import { useSpatialEngine } from './hooks/useSpatialEngine';", type: 'import' },
                      { num: 3, text: "import { LouvainCommunityDetector } from './ml/analyzer';", type: 'import' },
                      { num: 4, text: "", type: 'empty' },
                      { num: 5, text: "export default function SpatialCanvas({ codebasePath }) {", type: 'decl' },
                      { num: 6, text: "  const canvasRef = useRef(null);", type: 'hook' },
                      { num: 7, text: "  const { nodes, conduits, relaxation } = useSpatialEngine(codebasePath);", type: 'hook' },
                      { num: 8, text: "", type: 'empty' },
                      { num: 9, text: "  useEffect(() => {", type: 'hook' },
                      { num: 10, text: "    // 60 FPS WebGPU spatial force relaxation loop", type: 'comment' },
                      { num: 11, text: "    const detector = new LouvainCommunityDetector({ modularityThreshold: 0.84 });", type: 'code' },
                      { num: 12, text: "    const clusters = detector.partition(nodes, conduits);", type: 'code' },
                      { num: 13, text: "    relaxation.stabilize(clusters);", type: 'code' },
                      { num: 14, text: "  }, [codebasePath]);", type: 'close' },
                      { num: 15, text: "", type: 'empty' },
                      { num: 16, text: "  return <canvas ref={canvasRef} className=\"spatial-canvas\" />;", type: 'return' },
                      { num: 17, text: "}", type: 'close' }
                    ].map((line) => {
                      if (line.type === 'empty') {
                        return (
                          <div key={line.num} className="flex leading-5">
                            <span className="w-6 select-none text-right mr-4 shrink-0 text-[11px] opacity-40" style={{ color: activeTheme.textMuted }}>{line.num}</span>
                            <span>&nbsp;</span>
                          </div>
                        );
                      }
                      if (line.type === 'comment') {
                        return (
                          <div key={line.num} className="flex leading-5">
                            <span className="w-6 select-none text-right mr-4 shrink-0 text-[11px] opacity-40" style={{ color: activeTheme.textMuted }}>{line.num}</span>
                            <span className="italic opacity-60" style={{ color: activeTheme.textMuted }}>{line.text}</span>
                          </div>
                        );
                      }
                      return (
                        <div key={line.num} className="flex leading-5 truncate">
                          <span className="w-6 select-none text-right mr-4 shrink-0 text-[11px] opacity-40" style={{ color: activeTheme.textMuted }}>{line.num}</span>
                          <span style={{ color: activeTheme.text }}>
                            {line.text.split(/('.*?'|".*?"|\bimport\b|\bfrom\b|\bexport\b|\bdefault\b|\bfunction\b|\bconst\b|\bnew\b|\breturn\b)/g).map((token, idx) => {
                              if (!token) return null;
                              if (['import', 'from', 'export', 'default', 'function', 'const', 'new', 'return'].includes(token)) {
                                return (
                                  <span key={idx} className="font-semibold" style={{ color: activeTheme.accent }}>
                                    {token}
                                  </span>
                                );
                              }
                              if (token.startsWith("'") || token.startsWith('"')) {
                                return (
                                  <span key={idx} style={{ color: activeTheme.isDark ? '#34d399' : '#059669' }}>
                                    {token}
                                  </span>
                                );
                              }
                              if (token.includes('useRef') || token.includes('useEffect') || token.includes('useSpatialEngine')) {
                                return (
                                  <span key={idx} style={{ color: activeTheme.isDark ? '#38bdf8' : '#2563eb' }}>
                                    {token}
                                  </span>
                                );
                              }
                              if (token.includes('SpatialCanvas') || token.includes('LouvainCommunityDetector')) {
                                return (
                                  <span key={idx} style={{ color: activeTheme.isDark ? '#fcd34d' : '#b45309' }}>
                                    {token}
                                  </span>
                                );
                              }
                              return <span key={idx}>{token}</span>;
                            })}
                          </span>
                        </div>
                      );
                    })}
                  </pre>
                </div>

                {/* Console Panel matching TerminalPanel.jsx (Output | Terminal | Input) */}
                <div
                  className="border-t text-[10px] font-mono transition-colors duration-700 flex flex-col shrink-0"
                  style={{
                    backgroundColor: activeTheme.secondary,
                    borderColor: activeTheme.border,
                    color: activeTheme.text,
                  }}
                >
                  <div
                    className="h-6 border-b flex items-center justify-between pr-2 font-sans"
                    style={{ borderColor: activeTheme.border }}
                  >
                    <div className="flex items-center h-full text-[10px]">
                      <span
                        className="h-full px-2.5 border-r flex items-center opacity-70"
                        style={{ borderColor: activeTheme.border, color: activeTheme.textMuted }}
                      >
                        Output
                      </span>
                      <span
                        className="h-full px-2.5 border-r flex items-center font-medium"
                        style={{
                          borderColor: activeTheme.border,
                          backgroundColor: activeTheme.background,
                          color: activeTheme.text,
                        }}
                      >
                        Terminal
                      </span>
                      <span
                        className="h-full px-2.5 border-r flex items-center opacity-70"
                        style={{ borderColor: activeTheme.border, color: activeTheme.textMuted }}
                      >
                        Input
                      </span>
                    </div>
                    <Trash2 size={10} style={{ color: activeTheme.textMuted }} />
                  </div>
                  <div className="px-2.5 py-1.5 flex items-center gap-1.5 truncate text-[10px]">
                    <span style={{ color: activeTheme.accent }} className="font-semibold">D:\Neuron&gt;</span>
                    <span style={{ color: activeTheme.textMuted }}>theme loaded: {activeTheme.name}</span>
                  </div>
                </div>

              </div>

            </div>

            {/* StatusBar matching StatusBar.jsx v1.2.0 */}
            <div
              className="h-[22px] border-t flex items-center justify-between px-2.5 text-[10px] font-mono shrink-0 select-none transition-colors duration-700"
              style={{
                backgroundColor: activeTheme.secondary,
                borderColor: activeTheme.border,
                color: activeTheme.textMuted,
              }}
            >
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1" style={{ color: activeTheme.accent }}>
                  <GitBranch size={9} />
                  main*
                </span>
                <span className="opacity-35">·</span>
                <span>3 bridges</span>
                <span className="opacity-35">·</span>
                <span>42 nodes</span>
                <span className="opacity-35">·</span>
                <span className="text-emerald-500">0 errors</span>
              </div>
              <div className="flex items-center gap-2">
                <span>UTF-8</span>
                <span className="opacity-35">·</span>
                <span>LF</span>
                <span className="opacity-35">·</span>
                <span style={{ color: activeTheme.accent }}>Neuron v1.2.0</span>
                <span className="opacity-35">·</span>
                <Bell size={10} />
              </div>
            </div>

          </div>
        </div>

        {/* RIGHT COLUMN: Simple theme presentation */}
        <div className="lg:col-span-5 order-1 lg:order-2 text-left flex flex-col justify-center">
          <ScrollWriteHeading
            text="Customizable themes"
            as="h2"
            className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white mb-2 leading-snug"
          />
        </div>

      </div>
    </section>
  );
}
