'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import GlobeMap, { CityPin } from '../components/GlobeMap';
import KnowledgeGraph from '../components/KnowledgeGraph';
import { API_URL } from '../config';

type Position = { x: number; y: number; };
type Size = { w: number; h: number; };

type InteractivePanelProps = {
  children: React.ReactNode;
  initialPosition: Position;
  initialSize?: Size;
  isResizable?: boolean;
  className?: string;
};

// --- Resizer Hitbox Component ---
const ResizerHitbox = ({ dir, onDown }: { dir: string; onDown: (e: React.PointerEvent, d: string) => void }) => {
  let posClass = "";
  let cursor = "";
  if (dir === 'n') { posClass = "top-0 left-4 right-4 h-3"; cursor = "cursor-ns-resize"; }
  if (dir === 's') { posClass = "bottom-0 left-4 right-4 h-3"; cursor = "cursor-ns-resize"; }
  if (dir === 'e') { posClass = "right-0 top-4 bottom-4 w-3"; cursor = "cursor-ew-resize"; }
  if (dir === 'w') { posClass = "left-0 top-4 bottom-4 w-3"; cursor = "cursor-ew-resize"; }
  if (dir === 'nw') { posClass = "top-0 left-0 w-6 h-6"; cursor = "cursor-nwse-resize"; }
  if (dir === 'ne') { posClass = "top-0 right-0 w-6 h-6"; cursor = "cursor-nesw-resize"; }
  if (dir === 'sw') { posClass = "bottom-0 left-0 w-6 h-6"; cursor = "cursor-nesw-resize"; }
  if (dir === 'se') { posClass = "bottom-0 right-0 w-6 h-6"; cursor = "cursor-nwse-resize"; }

  return (
    <div
      className={`absolute z-50 resizer ${posClass} ${cursor}`}
      onPointerDown={(e) => onDown(e, dir)}
    />
  );
};

// --- Advanced Draggable & Resizable Wrapper ---
function InteractivePanel({ children, initialPosition, initialSize, isResizable = false, className = '' }: InteractivePanelProps) {
  const [pos, setPos] = useState<Position>(initialPosition);
  const [size, setSize] = useState<Size | undefined>(initialSize);
  const [isDragging, setIsDragging] = useState(false);

  const interactionRef = useRef<{
    type: 'drag' | 'resize'; dir?: string;
    startX: number; startY: number;
    startW: number; startH: number;
    startPosX: number; startPosY: number;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, svg, .resizer')) return;

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    interactionRef.current = {
      type: 'drag',
      startX: e.clientX, startY: e.clientY,
      startW: size?.w || 0, startH: size?.h || 0,
      startPosX: pos.x, startPosY: pos.y
    };
    setIsDragging(true);
  };

  const handleResizeDown = (e: React.PointerEvent, dir: string) => {
    e.stopPropagation();
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);

    interactionRef.current = {
      type: 'resize', dir,
      startX: e.clientX, startY: e.clientY,
      startW: size?.w || 0, startH: size?.h || 0,
      startPosX: pos.x, startPosY: pos.y
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactionRef.current) return;

    const { type, dir, startX, startY, startW, startH, startPosX, startPosY } = interactionRef.current;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (type === 'drag') {
      setPos({ x: startPosX + dx, y: startPosY + dy });
    } else if (type === 'resize' && dir && size) {
      let newW = startW;
      let newH = startH;
      let newX = startPosX;
      let newY = startPosY;

      if (dir.includes('e')) newW += dx;
      if (dir.includes('s')) newH += dy;
      if (dir.includes('w')) { newW -= dx; newX += dx; }
      if (dir.includes('n')) { newH -= dy; newY += dy; }

      if (newW < 300) { newX += (newW - 300); newW = 300; }
      if (newH < 300) { newY += (newH - 300); newH = 300; }

      setSize({ w: newW, h: newH });
      setPos({ x: newX, y: newY });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    interactionRef.current = null;
    setIsDragging(false);
  };

  const dimensions = size ? { width: `${size.w}px`, height: `${size.h}px` } : {};

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={`absolute flex flex-col ${isDragging ? 'cursor-grabbing' : ''} ${className}`}
      style={{ transform: `translate(${pos.x}px, ${pos.y}px)`, ...dimensions }}
    >
      {isResizable && ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map(dir => (
        <ResizerHitbox key={dir} dir={dir} onDown={handleResizeDown} />
      ))}
      <div className="h-full w-full">{children}</div>
    </div>
  );
}

// --- Modern SVG Icons ---
const AnalysisIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
  </svg>
);

const GraphIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="18" cy="5" r="3"></circle>
    <circle cx="6" cy="12" r="3"></circle>
    <circle cx="18" cy="19" r="3"></circle>
    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
  </svg>
);

export default function ResultsPage() {
  const router = useRouter();

  const [candidates, setCandidates] = useState<CityPin[]>([]);
  const [activeCandidate, setActiveCandidate] = useState<CityPin | null>(null);
  const [activePinId, setActivePinId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [isGraphExpanded, setIsGraphExpanded] = useState(true);
  const [isAnalysisExpanded, setIsAnalysisExpanded] = useState(true);
  const [isTextExpanded, setIsTextExpanded] = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/nlp/prompt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '' }),
    })
      .then((res) => res.json())
      .then((data) => {
        const parsedCandidates = JSON.parse(data.candidates);
        setCandidates(parsedCandidates);
        setActiveCandidate(parsedCandidates[0]);
        setActivePinId(parsedCandidates[0].id);
      })
      .catch(() => setError('Failed to fetch'));
  }, []);

  const handleCandidateSelect = (c: CityPin) => {
    setActiveCandidate(c);
    setActivePinId(c.id);
    setIsAnalysisExpanded(true);
    setIsGraphExpanded(true);
    setIsTextExpanded(false);
  };

  const handleMapBackgroundClick = () => {
    setActivePinId(null);
  };

  if (error) return <div className="p-10 text-red-500">{error}</div>;

  if (candidates.length === 0) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#2d3250]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#676f9d]/30 border-t-[#f9b17a]" />
          <p className="text-sm font-medium text-[#ffffff]/80">Analyzing location data...</p>
        </div>
      </div>
    );
  }

  const textIsLong = activeCandidate ? activeCandidate.summary.length > 150 : false;

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#ffffff] font-sans">

      {/* Top Bar */}
      <div className="flex items-center px-6 py-4 border-b border-[#676f9d]/20 bg-white shadow-sm z-50 relative">
        <button
          onClick={() => router.push('/')}
          className="rounded-full border border-[#676f9d]/40 bg-transparent px-5 py-2 text-sm font-semibold text-[#424769] transition-colors hover:bg-[#676f9d]/10"
        >
          ← New query
        </button>
        <span className="ml-5 text-xl font-extrabold tracking-tight text-[#2d3250]">GraphGuessr</span>
      </div>

      <div className="flex-1 relative bg-[#2d3250] overflow-hidden">

        {/* Map Layer */}
        <div className="absolute inset-0 z-0">
          <GlobeMap
            pins={candidates}
            activePinId={activePinId}
            onPinClick={handleCandidateSelect}
            onMapClick={handleMapBackgroundClick}
          />
        </div>

        {/* --- Persistent Toggles (Bottom Left) --- */}
        <div className="absolute bottom-8 left-8 z-20 flex gap-4">
          <button
            onClick={() => setIsAnalysisExpanded(!isAnalysisExpanded)}
            className={`flex h-14 w-14 items-center justify-center rounded-full border shadow-[0_8px_20px_rgba(0,0,0,0.3)] transition-transform hover:scale-110 ${
              isAnalysisExpanded 
                ? 'border-[#f9b17a] bg-[#f9b17a]/10 text-[#f9b17a]' 
                : 'border-[#676f9d]/40 bg-[#2d3250] text-[#f9b17a] hover:border-[#f9b17a]'
            }`}
            title="Toggle AI Analysis"
          >
            <AnalysisIcon />
          </button>

          {activeCandidate && (
            <button
              onClick={() => setIsGraphExpanded(!isGraphExpanded)}
              className={`flex h-14 w-14 items-center justify-center rounded-full border shadow-[0_8px_20px_rgba(0,0,0,0.2)] transition-transform hover:scale-110 ${
                isGraphExpanded 
                  ? 'border-[#2d3250] bg-[#ffffff] text-[#2d3250]' 
                  : 'border-[#676f9d]/30 bg-[#ffffff]/80 text-[#2d3250] hover:border-[#2d3250] hover:bg-[#ffffff]'
              }`}
              title="Toggle Relational Graph"
            >
              <GraphIcon />
            </button>
          )}
        </div>

        {/* --- Analysis Panel --- */}
        {isAnalysisExpanded && activeCandidate && (
          <InteractivePanel initialPosition={{ x: 32, y: 32 }} className="z-10 w-[400px]">
            <div className="w-full h-2 flex justify-center mt-3 absolute top-0 left-0 pointer-events-none z-50">
               <div className="w-10 h-1 bg-[#676f9d]/40 rounded-full" />
            </div>

            <div className="rounded-[24px] border border-[#676f9d]/30 bg-[#2d3250]/95 p-6 pt-7 backdrop-blur-xl shadow-[0_12px_40px_rgba(0,0,0,0.3)] flex flex-col gap-5 text-white h-full">
              <div className="flex justify-between items-center mb-1">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-[#f9b17a] animate-pulse" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#f9b17a]">AI Analysis</h3>
                </div>
                <button onClick={() => setIsAnalysisExpanded(false)} className="text-[#676f9d] transition-colors hover:text-[#ffffff]">✕</button>
              </div>

              <div className="min-h-[60px]">
                <p className={`text-sm leading-relaxed text-[#ffffff]/90 transition-all ${isTextExpanded || !textIsLong ? '' : 'line-clamp-3'}`}>
                  {activeCandidate.summary}
                </p>
                <div className="mt-2 h-[18px]">
                  {textIsLong && (
                    <button
                      onClick={() => setIsTextExpanded(!isTextExpanded)}
                      className="text-xs font-bold text-[#f9b17a] hover:underline"
                    >
                      {isTextExpanded ? 'Collapse' : '... Expand all'}
                    </button>
                  )}
                </div>
              </div>

              <div className="h-px w-full bg-[#676f9d]/30" />

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#676f9d] mb-3">Top Candidates</h3>
                <div className="flex flex-col gap-2">
                  {candidates.map((c, i) => {
                    const isActive = activePinId === c.id;
                    return (
                      <button
                        key={c.id}
                        onClick={() => handleCandidateSelect(c)}
                        className={`group relative flex w-full items-center justify-between overflow-hidden rounded-xl border p-3 text-left transition-all duration-200 ${
                          isActive ? 'border-[#f9b17a] bg-[#f9b17a]/10 shadow-[0_0_15px_rgba(249,177,122,0.15)]' : 'border-[#676f9d]/20 bg-[#424769]/30 hover:border-[#676f9d]/60'
                        }`}
                      >
                        <div className="flex items-center gap-3 z-10">
                          <span className={`text-sm font-black ${isActive ? 'text-[#f9b17a]' : 'text-[#676f9d]'}`}>{i + 1}</span>
                          <span className={`text-sm font-bold ${isActive ? 'text-[#ffffff]' : 'text-[#ffffff]/70'}`}>{c.name}</span>
                        </div>
                        <span className={`text-xs font-bold z-10 ${isActive ? 'text-[#f9b17a]' : 'text-[#676f9d]'}`}>{c.probability}%</span>
                        <div className={`absolute bottom-0 left-0 h-1 transition-all duration-500 ${isActive ? 'bg-[#f9b17a]/50' : 'bg-[#676f9d]/20'}`} style={{ width: `${c.probability}%` }} />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </InteractivePanel>
        )}

        {/* --- Graph Panel --- */}
        {isGraphExpanded && activeCandidate && (
          <InteractivePanel
            // 450 (width) + 32 (padding) = 482
            // 400 (height) + 32 (padding) + 75 (approx top bar height) = 507
            initialPosition={{
              x: typeof window !== 'undefined' ? window.innerWidth - 482 : 800,
              y: typeof window !== 'undefined' ? window.innerHeight - 507 : 150
            }}
            initialSize={{ w: 450, h: 400 }}
            isResizable={true}
            className="z-10"
          >
            <div className="flex flex-col overflow-hidden rounded-[24px] border border-[#676f9d]/30 bg-[#2d3250]/95 backdrop-blur-xl shadow-[0_12px_40px_rgba(0,0,0,0.3)] h-full w-full">
              <div className="flex items-center justify-between border-b border-[#676f9d]/30 bg-[#424769]/50 px-5 py-3 pt-6">

                <div className="w-10 h-1 bg-[#ffffff]/30 rounded-full absolute top-2 left-1/2 -translate-x-1/2 pointer-events-none" />

                <div className="flex items-center gap-2">
                  <span className="text-[#f9b17a]"><GraphIcon /></span>
                  <h3 className="text-sm font-bold text-[#ffffff]">Relational Graph : {activeCandidate.name}</h3>
                </div>
                <button onClick={() => setIsGraphExpanded(false)} className="text-[#676f9d] transition-colors hover:text-[#ffffff] z-50">✕</button>
              </div>

              <div className="w-full flex-1 relative bg-[#ffffff]">
                <KnowledgeGraph graph={activeCandidate.graph} />
              </div>
            </div>
          </InteractivePanel>
        )}

      </div>
    </div>
  );
}