import { useState, useRef, useEffect, useCallback } from 'react';
import { ChevronDown, ChevronRight, Check, Copy, ArrowUp, Cpu, FileCode2 } from 'lucide-react';
import { ScrollWriteHeading } from '../ScrollReveal';

const INITIAL_MESSAGES = [
  {
    id: 'msg-1',
    sender: 'agent',
    time: '12:00',
    steps: [
      { step: 'Parsed AST & Louvain community index' },
      { step: 'Connected 40 spatial conduits' }
    ],
    thought: 'Inspecting spatial graph topology for misaligned nodes across runtime and parser domains...',
    text: 'Hello! I am AI. I can inspect your codebase AST, navigate spatial conduits, and execute automated refactors. What would you like to explore?'
  }
];

const SUGGESTED_OPTIONS = [
  { id: 'opt-1', label: 'Fix alignment' },
  { id: 'opt-2', label: 'Explain code structure' },
  { id: 'opt-3', label: 'Find dependencies' }
];

const DEMO_COMMAND = "Fix alignment";
const DEMO_RESPONSE = "Alignment is fixed across all spatial nodes.";
const DOWNLOAD_FULL_TEXT = "To interact with your codebase, download Neuron";
const PREFIX = "To interact with your codebase, ";

export default function AiAgentShowcase() {
  const [messages, setMessages] = useState(INITIAL_MESSAGES);
  const [inputValue, setInputValue] = useState('');
  const [isTypingAnimation, setIsTypingAnimation] = useState(false);
  const [options, setOptions] = useState([]);
  const [userInteracted, setUserInteracted] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [selectedModel, setSelectedModel] = useState('Local AI');
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [expandedWorked, setExpandedWorked] = useState({});
  const [expandedThoughts, setExpandedThoughts] = useState({ 'msg-1': false });

  const messagesBoxRef = useRef(null);
  const idRef = useRef(100);
  const typewriterTimeoutRef = useRef(null);
  const sectionRef = useRef(null);
  const hasTriggeredRef = useRef(false);

  const scrollToDownload = () => {
    const el = document.getElementById('download-hero');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const scrollToBottom = () => {
    if (messagesBoxRef.current) {
      messagesBoxRef.current.scrollTop = messagesBoxRef.current.scrollHeight;
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, inputValue, options]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (typewriterTimeoutRef.current) {
        clearTimeout(typewriterTimeoutRef.current);
      }
    };
  }, []);

  const handleCopy = (msgId, code) => {
    try {
      navigator.clipboard?.writeText(code);
      setCopiedId(msgId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard write unavailable in headless preview
    }
  };

  const toggleThought = (msgId) => {
    setExpandedThoughts(prev => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  const toggleWorked = (msgId) => {
    setExpandedWorked(prev => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  // Stream assistant response character-by-character
  const streamAgentResponse = useCallback((fullText, isDownload = false, extraProps = {}, onDone) => {
    idRef.current += 1;
    const agentMsgId = `agent-${idRef.current}`;

    const agentMsg = {
      id: agentMsgId,
      sender: 'agent',
      time: '12:01',
      isDownload,
      displayedText: '',
      ...extraProps
    };

    setMessages(prev => [...prev, agentMsg]);

    let charIndex = 0;
    const streamTick = () => {
      if (charIndex < fullText.length) {
        charIndex += Math.min(2, fullText.length - charIndex);
        const currentSlice = fullText.slice(0, charIndex);
        setMessages(prev =>
          prev.map(m => (m.id === agentMsgId ? { ...m, displayedText: currentSlice } : m))
        );
        typewriterTimeoutRef.current = setTimeout(streamTick, 18);
      } else {
        setMessages(prev =>
          prev.map(m => (m.id === agentMsgId ? { ...m, displayedText: fullText } : m))
        );
        if (onDone) onDone();
      }
    };

    typewriterTimeoutRef.current = setTimeout(streamTick, 30);
  }, []);

  // Execute user action (from chip click or input submission) -> streams "To interact with your codebase, download Neuron"
  const executeUserAction = useCallback((promptText) => {
    if (typewriterTimeoutRef.current) {
      clearTimeout(typewriterTimeoutRef.current);
    }
    setIsTypingAnimation(false);
    setOptions([]); // hide chips when action is executed

    idRef.current += 1;
    const userMsg = {
      id: `user-${idRef.current}`,
      sender: 'user',
      time: '12:01',
      text: promptText
    };

    setMessages(prev => [...prev, userMsg]);
    setInputValue('');

    typewriterTimeoutRef.current = setTimeout(() => {
      streamAgentResponse(DOWNLOAD_FULL_TEXT, true);
    }, 280);
  }, [streamAgentResponse]);

  // Automated Typewriter Demo on scroll:
  // 1. Types "Fix alignment" into input
  // 2. Submits user message
  // 3. Types response with steps and proposed refactor
  // 4. AFTER response is finished typing, reveals the 3 command chips!
  const startTypewriterDemo = useCallback(() => {
    setIsTypingAnimation(true);
    let charIndex = 0;

    const typeNextChar = () => {
      if (charIndex < DEMO_COMMAND.length) {
        charIndex += 1;
        setInputValue(DEMO_COMMAND.slice(0, charIndex));
        typewriterTimeoutRef.current = setTimeout(typeNextChar, 50);
      } else {
        // Finished typing command in input
        typewriterTimeoutRef.current = setTimeout(() => {
          setIsTypingAnimation(false);
          setInputValue('');

          idRef.current += 1;
          const userMsg = {
            id: `user-${idRef.current}`,
            sender: 'user',
            time: '12:01',
            text: DEMO_COMMAND
          };

          setMessages(prev => [...prev, userMsg]);

          // Typewrite the alignment fixed response with authentic agentic steps
          typewriterTimeoutRef.current = setTimeout(() => {
            streamAgentResponse(
              DEMO_RESPONSE, 
              false, 
              {
                steps: [
                  { step: 'Calculated Coulomb repulsion & Hooke springs' },
                  { step: 'Settled velocity momentum across 40 folder nodes' }
                ],
                thought: 'Applying 60 FPS verlet physics relaxation loop on cluster centers...',
                refactor: {
                  filePath: 'frontend/src/App.jsx',
                  applied: true,
                  code: 'relaxation.stabilize(clusters);\nspatialEngine.alignNodes({ smoothDecay: 0.85 });'
                }
              },
              () => {
                // After typing finishes, reveal the three command chips!
                setTimeout(() => {
                  setOptions(SUGGESTED_OPTIONS);
                }, 200);
              }
            );
          }, 300);
        }, 350);
      }
    };

    typewriterTimeoutRef.current = setTimeout(typeNextChar, 350);
  }, [streamAgentResponse]);

  // Trigger typewriter demo when user scrolls down to this section
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const handleScrollCheck = () => {
      if (hasTriggeredRef.current || userInteracted) return;
      const rect = el.getBoundingClientRect();
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight;

      if (rect.top <= viewportHeight * 0.75 && rect.bottom >= viewportHeight * 0.25) {
        hasTriggeredRef.current = true;
        setTimeout(() => {
          startTypewriterDemo();
        }, 300);
        window.removeEventListener('scroll', handleScrollCheck);
      }
    };

    window.addEventListener('scroll', handleScrollCheck, { passive: true });
    setTimeout(handleScrollCheck, 400);

    return () => {
      window.removeEventListener('scroll', handleScrollCheck);
    };
  }, [startTypewriterDemo, userInteracted]);

  // User manually clicking a suggested chip -> streams try Neuron
  const handleSelectOption = (label) => {
    setUserInteracted(true);
    hasTriggeredRef.current = true;
    executeUserAction(label);
  };

  // User manually typing and submitting -> streams try Neuron
  const handleSendMessage = (e) => {
    e?.preventDefault();
    setUserInteracted(true);
    hasTriggeredRef.current = true;
    const text = inputValue.trim();
    if (!text) return;
    executeUserAction(text);
  };

  const handleInputChange = (e) => {
    setUserInteracted(true);
    hasTriggeredRef.current = true;
    if (typewriterTimeoutRef.current) {
      clearTimeout(typewriterTimeoutRef.current);
    }
    setIsTypingAnimation(false);
    setInputValue(e.target.value);
  };

  return (
    <section ref={sectionRef} className="mb-24 sm:mb-28 w-full text-left">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        
        {/* LEFT COLUMN: Simplified AI integration copy */}
        <div className="lg:col-span-5 text-left flex flex-col justify-center">
          <ScrollWriteHeading
            text="Integrate AI with your codebase"
            as="h2"
            className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white mb-2 leading-snug"
          />
        </div>

        {/* RIGHT COLUMN: Latest v1.2.0 Containerless Assistant Panel matching RightPanelContainer.jsx & AiChatView.jsx */}
        <div className="lg:col-span-7 w-full">
          <div className="w-full bg-[#121314] border border-[#242628] rounded-xl overflow-hidden shadow-2xl font-sans text-xs text-[#e2e8f0] flex flex-col h-[500px] sm:h-[520px] relative">
            
            {/* Header matching RightPanelContainer.jsx & ModelSelectorDropdown.jsx */}
            <div className="h-8 bg-[#191a1b] border-b border-[#242628] px-3 flex items-center justify-between select-none shrink-0 relative z-20">
              <span className="text-[11px] font-medium text-[#e2e8f0] tracking-tight">AI Agent</span>
              
              {/* Containerless model selector */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setModelMenuOpen(prev => !prev)}
                  className="flex items-center gap-1.5 text-[11px] font-mono text-[#94a3b8] hover:text-white transition-colors cursor-pointer py-0.5 px-1"
                >
                  <Cpu size={11} className="text-[#3b82f6]" />
                  <span>{selectedModel}</span>
                  <ChevronDown size={10} className="opacity-70" />
                </button>
                {modelMenuOpen && (
                  <div
                    className="absolute right-0 top-full mt-1 w-40 rounded-md border border-[#242628] bg-[#191a1b] shadow-xl py-1 z-30"
                    onMouseLeave={() => setModelMenuOpen(false)}
                  >
                    {['Local AI', 'Gemini 2.5 Flash', 'Gemini 2.5 Pro'].map(model => (
                      <button
                        key={model}
                        type="button"
                        onClick={() => {
                          setSelectedModel(model);
                          setModelMenuOpen(false);
                        }}
                        className="w-full px-2.5 py-1 text-left text-[11px] font-mono flex items-center justify-between hover:bg-[#222426] cursor-pointer transition-colors"
                        style={{ color: selectedModel === model ? '#3b82f6' : '#cbd5e1' }}
                      >
                        <span>{model}</span>
                        {selectedModel === model && <Check size={10} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Containerless Messages Flow matching AiChatView.jsx */}
            <div ref={messagesBoxRef} className="flex-1 px-4 pt-3.5 pb-28 space-y-4 overflow-y-auto bg-[#121314] text-[12px] [&::-webkit-scrollbar]:w-1">
              {messages.map((msg, mIdx) => {
                if (msg.sender === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="bg-[#2a2c2e] text-[#f1f5f9] px-3.5 py-2 rounded-2xl max-w-[85%] text-[12px] leading-relaxed shadow-sm">
                        {msg.text}
                      </div>
                    </div>
                  );
                }

                const currentText = msg.displayedText ?? msg.text ?? '';
                const isThoughtOpen = expandedThoughts[msg.id] ?? false;
                const isWorkedOpen = expandedWorked[msg.id] ?? false;
                const workedSeconds = msg.refactor ? 2 : mIdx === 0 ? 1 : 2;

                return (
                  <div key={msg.id} className="flex flex-col items-start space-y-2 w-full">
                    {/* WorkedSummaryDrawer matching AiChatView.jsx */}
                    {msg.steps && msg.steps.length > 0 && (
                      <div className="w-full">
                        <button
                          type="button"
                          onClick={() => toggleWorked(msg.id)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#64748b] hover:text-[#cbd5e1] transition-colors cursor-pointer select-none"
                        >
                          {isWorkedOpen ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
                          <span>Worked for {workedSeconds}s</span>
                          <span className="opacity-40">·</span>
                          <span>Explored {msg.steps.length} checks</span>
                          {msg.refactor && (
                            <>
                              <span className="opacity-40">·</span>
                              <span className="text-[#94a3b8]">App.jsx</span>
                              <span className="text-emerald-400">+4</span>
                              <span className="text-rose-400">-2</span>
                            </>
                          )}
                        </button>
                        {isWorkedOpen && (
                          <div className="mt-1.5 pl-3 border-l border-[#242628] space-y-1">
                            {msg.steps.map((st, sIdx) => (
                              <div key={sIdx} className="flex items-center gap-2 text-[11px] font-mono">
                                <Check size={11} className="text-emerald-400 shrink-0" strokeWidth={2.5} />
                                <span className="text-[#94a3b8]">{st.step}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Collapsible Thinking Process Accordion (matches containerless IDE trace) */}
                    {msg.thought && (
                      <div className="w-full border border-[#242628] bg-[#161719]/50 rounded-md overflow-hidden">
                        <button
                          type="button"
                          onClick={() => toggleThought(msg.id)}
                          className="w-full px-2.5 py-1.5 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#94a3b8] hover:bg-[#1e2022] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            {isThoughtOpen ? <ChevronDown size={11} className="shrink-0" /> : <ChevronRight size={11} className="shrink-0" />}
                            <span>Thinking Process</span>
                          </div>
                          <span className="text-[9px] text-[#64748b]">Thought trace</span>
                        </button>
                        {isThoughtOpen && (
                          <div className="px-3 py-2 text-[11px] font-mono leading-relaxed border-t border-[#242628] text-[#94a3b8] whitespace-pre-wrap bg-[#121314]">
                            {msg.thought}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Containerless Rendered Response Text */}
                    <div className="leading-[1.6] text-[12.5px] text-[#e2e8f0]">
                      {msg.isDownload ? (
                        <span className="flex items-center gap-1 flex-wrap text-[#cbd5e1]">
                          {(() => {
                            if (currentText.length <= PREFIX.length) {
                              return <span>{currentText}</span>;
                            }
                            const linkText = currentText.slice(PREFIX.length);
                            return (
                              <>
                                <span>{PREFIX}</span>
                                <button
                                  type="button"
                                  onClick={scrollToDownload}
                                  className="text-[#3b82f6] underline hover:text-[#60a5fa] font-medium cursor-pointer transition-colors"
                                >
                                  {linkText}
                                </button>
                              </>
                            );
                          })()}
                        </span>
                      ) : (
                        currentText
                      )}
                    </div>

                    {/* Clean Diff / Applied Refactor Block */}
                    {msg.refactor && (
                      <div className="w-full border border-[#242628] bg-[#161719] rounded-lg overflow-hidden mt-1">
                        <div className="px-3 py-1.5 border-b border-[#242628] bg-[#191a1b] flex items-center justify-between">
                          <div className="flex items-center gap-2 min-w-0">
                            <FileCode2 size={11} className="text-[#3b82f6] shrink-0" />
                            <span className="text-[11px] font-mono text-[#cbd5e1] truncate">
                              {msg.refactor.filePath}
                            </span>
                            <span className="text-[10px] font-mono text-emerald-400">+4</span>
                            <span className="text-[10px] font-mono text-rose-400">-2</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                              <Check size={10} /> Applied
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.id, msg.refactor.code)}
                              className="p-1 rounded hover:bg-[#242628] text-[#94a3b8] hover:text-white transition-colors cursor-pointer"
                              title="Copy patch"
                            >
                              {copiedId === msg.id ? <Check size={10} className="text-emerald-400" /> : <Copy size={10} />}
                            </button>
                          </div>
                        </div>
                        <pre className="px-3 py-2 text-[11px] font-mono leading-relaxed text-[#94a3b8] bg-[#121314] overflow-x-auto">
                          {msg.refactor.code}
                        </pre>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Gradient-Faded Floating Bottom Input matching AiChatView.jsx */}
            <div
              className="absolute bottom-0 left-0 right-0 px-3.5 pt-6 pb-3 flex flex-col gap-2 z-10 pointer-events-none"
              style={{
                background: 'linear-gradient(to top, #121314 58%, transparent 100%)',
              }}
            >
              {/* Minimalist Suggested Option Chips */}
              {options.length > 0 && (
                <div className="flex flex-wrap gap-1.5 select-none pointer-events-auto">
                  {options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectOption(opt.label)}
                      className="px-2.5 py-1 rounded-full bg-[#191a1b] hover:bg-[#222426] border border-[#242628] text-[10.5px] font-mono text-[#94a3b8] hover:text-white transition-all cursor-pointer flex items-center gap-1 active:scale-[0.98]"
                    >
                      <span>{opt.label}</span>
                      <span className="text-[#3b82f6]">→</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Floating Input Container with @App.jsx context & circular ArrowUp send button */}
              <form
                onSubmit={handleSendMessage}
                className="pointer-events-auto bg-[#191a1b] border border-[#242628] focus-within:border-[#3b82f6]/60 rounded-xl px-3 py-2 shadow-xl transition-colors flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-[#64748b]">
                  <div className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-[#121314] border border-[#242628] text-[#94a3b8]">
                      @App.jsx
                    </span>
                    <span className="opacity-60">Active AST context</span>
                  </div>
                  <span className="opacity-50">Enter to send</span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={inputValue}
                    onChange={handleInputChange}
                    placeholder="Ask AI or request refactor..."
                    className="w-full bg-transparent text-[12px] text-white placeholder-[#64748b] focus:outline-none font-sans"
                  />
                  <button
                    type="submit"
                    disabled={isTypingAnimation}
                    title="Send prompt"
                    className="w-7 h-7 rounded-full bg-[#3b82f6] hover:bg-[#2563eb] disabled:opacity-50 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  >
                    <ArrowUp size={13} strokeWidth={2.5} />
                  </button>
                </div>
              </form>
            </div>

          </div>
        </div>

      </div>
    </section>
  );
}
