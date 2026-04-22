'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import GlobeMap, { CityPin } from '../components/GlobeMap';
import KnowledgeGraph from '../components/KnowledgeGraph';
import { API_URL } from '../config';

type Position = {
  x: number;
  y: number;
};

type DraggablePanelProps = {
  children: React.ReactNode;
  initialPosition: Position;
  className?: string;
};

// --- Draggable Wrapper ---
function DraggablePanel({ children, initialPosition, className = '' }: DraggablePanelProps) {
  const [pos, setPos] = useState(initialPosition);
  const dragRef = useRef<{ startX: number; startY: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Ignore drag if the user is clicking a button, a link, or inside the D3 SVG graph
    const target = e.target as HTMLElement;
    if (target.closest('button, a, svg')) return;

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX - pos.x,
      startY: e.clientY - pos.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      setPos({
        x: e.clientX - dragRef.current.startX,
        y: e.clientY - dragRef.current.startY,
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    dragRef.current = null;
    setIsDragging(false);
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={`absolute ${isDragging ? 'cursor-grabbing' : 'cursor-grab'} ${className}`}
      style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
    >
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
  const [error, setError] = useState<string | null>(null);

  const [isGraphExpanded, setIsGraphExpanded] = useState(true);
  const [isAnalysisExpanded, setIsAnalysisExpanded] = useState(true);
  const [isTextExpanded, setIsTextExpanded] = useState(false);

  // --- Fetch from backend ---
  useEffect(() => {
    fetch(`${API_URL}/nlp/prompt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '' }),
    })
      .then((res) => res.json())
      .then((data) => {
        setCandidates(JSON.parse(data.candidates));
        setActiveCandidate(JSON.parse(data.candidates)[0]);
      })
      .catch(() => setError('Failed to fetch'));
  }, []);

  if (error) {
    return <div className="p-10 text-red-500">{error}</div>;
  }

  if (!activeCandidate) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#2d3250]">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#676f9d]/30 border-t-[#f9b17a]" />
          <p className="text-sm font-medium text-[#ffffff]/80">Analyzing location data...</p>
        </div>
      </div>
    );
  }

  // Threshold for "Expand all" button (approx 3 lines)
  const textIsLong = activeCandidate.summary.length > 150;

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

        {/* Map */}
        <div className="absolute inset-0 z-0">
          <GlobeMap
            pins={candidates}
            activePinId={activeCandidate.id}
            onPinClick={setActiveCandidate}
          />
        </div>

        {/* --- Collapsed Toggles (Bottom Left) --- */}
        <div className="absolute bottom-8 left-8 z-20 flex gap-4">
          {!isAnalysisExpanded && (
            <button
              onClick={() => setIsAnalysisExpanded(true)}
              className="flex h-14 w-14 items-center justify-center rounded-full border border-[#676f9d]/40 bg-[#2d3250] text-[#f9b17a] shadow-[0_8px_20px_rgba(0,0,0,0.3)] transition-transform hover:scale-110 hover:border-[#f9b17a]"
              title="Open AI Analysis"
            >
              <AnalysisIcon />
            </button>
          )}

          {!isGraphExpanded && (
            <button
              onClick={() => setIsGraphExpanded(true)}
              className="flex h-14 w-14 items-center justify-center rounded-full border border-[#676f9d]/30 bg-[#ffffff] text-[#2d3250] shadow-[0_8px_20px_rgba(0,0,0,0.2)] transition-transform hover:scale-110 hover:border-[#2d3250]"
              title="Open Relational Graph"
            >
              <GraphIcon />
            </button>
          )}
        </div>

        {/* --- Analysis Panel --- */}
        {isAnalysisExpanded && (
          <DraggablePanel initialPosition={{ x: 32, y: 32 }} className="z-10 w-[400px]">
            <div className="rounded-[24px] border border-[#676f9d]/30 bg-[#2d3250]/95 p-6 backdrop-blur-xl shadow-[0_12px_40px_rgba(0,0,0,0.3)] flex flex-col gap-5 text-white">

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
                {textIsLong && (
                  <button
                    onClick={() => setIsTextExpanded(!isTextExpanded)}
                    className="text-xs font-bold text-[#f9b17a] mt-2 hover:underline"
                  >
                    {isTextExpanded ? 'Collapse' : '... Expand all'}
                  </button>
                )}
              </div>

              <div className="h-px w-full bg-[#676f9d]/30" />

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#676f9d] mb-3">Top Candidates</h3>
                <div className="flex flex-col gap-2">
                  {candidates.map((c, i) => {
                    const isActive = c.id === activeCandidate.id;

                    return (
                      <button
                        key={c.id}
                        onClick={() => {
                          setActiveCandidate(c);
                          setIsTextExpanded(false);
                        }}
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
          </DraggablePanel>
        )}

        {/* --- Graph Panel --- */}
        {isGraphExpanded && (
          <DraggablePanel initialPosition={{ x: typeof window !== 'undefined' ? window.innerWidth - 500 : 800, y: 150 }} className="z-10">
            <div className="flex flex-col overflow-hidden rounded-[24px] border border-[#676f9d]/30 bg-[#2d3250]/95 backdrop-blur-xl shadow-[0_12px_40px_rgba(0,0,0,0.3)] resize-both min-w-[300px] min-h-[300px]" style={{ width: '450px', height: '400px' }}>

              <div className="flex items-center justify-between border-b border-[#676f9d]/30 bg-[#424769]/50 px-5 py-3 pt-6 cursor-grab active:cursor-grabbing">
                <div className="flex items-center gap-2">
                  <span className="text-[#f9b17a]"><GraphIcon /></span>
                  <h3 className="text-sm font-bold text-[#ffffff]">Relational Graph</h3>
                </div>
                <button onClick={() => setIsGraphExpanded(false)} className="text-[#676f9d] transition-colors hover:text-[#ffffff] z-50">✕</button>
              </div>

              <div className="w-full h-full relative bg-[#ffffff]">
                <KnowledgeGraph graph={activeCandidate.graph} />
              </div>

            </div>
          </DraggablePanel>
        )}

      </div>
    </div>
  );
}