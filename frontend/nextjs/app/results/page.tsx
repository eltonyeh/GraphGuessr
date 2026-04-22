'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import GlobeMap, { CityPin } from '../components/GlobeMap';
import KnowledgeGraph from '../components/KnowledgeGraph';

// Cape Town Graph
const capeTownGraph1 = JSON.stringify({
  nodes: [
    { id: "wd:Q5465", label: "Cape Town1", isTarget: true },
    { id: "wd:Q1185115", label: "City of Cape Town" },
    { id: "wd:Q1718867", label: "Lion's Head" },
    { id: "wd:Q531909", label: "Table Bay" },
    { id: "wd:Q3642248", label: "Green Point Lighthouse" },
    { id: "wd:Q192493", label: "Robben Island" },
    { id: "wd:Q3643705", label: "Robben Island Lighthouse" },
    { id: "wd:Q227807", label: "South African Astronomical Observatory" },
    { id: "wd:Q213360", label: "Table Mountain" }
  ],
  edges: [
    { nodeA: "wd:Q1718867", nodeB: "wd:Q5465" }, { nodeA: "wd:Q531909", nodeB: "wd:Q5465" },
    { nodeA: "wd:Q3642248", nodeB: "wd:Q1185115" }, { nodeA: "wd:Q192493", nodeB: "wd:Q1185115" },
    { nodeA: "wd:Q3643705", nodeB: "wd:Q1185115" }, { nodeA: "wd:Q227807", nodeB: "wd:Q1185115" },
    { nodeA: "wd:Q213360", nodeB: "wd:Q1185115" }, { nodeA: "wd:Q1185115", nodeB: "wd:Q5465" }
  ]
});

const capeTownGraph2 = JSON.stringify({
  nodes: [
    { id: "wd:Q5465", label: "Cape Town2", isTarget: true },
    { id: "wd:Q1185115", label: "City of Cape Town" },
    { id: "wd:Q1718867", label: "Lion's Head" },
    { id: "wd:Q531909", label: "Table Bay" },
    { id: "wd:Q3642248", label: "Green Point Lighthouse" },
    { id: "wd:Q192493", label: "Robben Island" },
    { id: "wd:Q3643705", label: "Robben Island Lighthouse" },
    { id: "wd:Q227807", label: "South African Astronomical Observatory" },
    { id: "wd:Q213360", label: "Table Mountain" }
  ],
  edges: [
    { nodeA: "wd:Q1718867", nodeB: "wd:Q5465" }, { nodeA: "wd:Q531909", nodeB: "wd:Q5465" },
    { nodeA: "wd:Q3642248", nodeB: "wd:Q1185115" }, { nodeA: "wd:Q192493", nodeB: "wd:Q1185115" },
    { nodeA: "wd:Q3643705", nodeB: "wd:Q1185115" }, { nodeA: "wd:Q227807", nodeB: "wd:Q1185115" },
    { nodeA: "wd:Q213360", nodeB: "wd:Q1185115" }, { nodeA: "wd:Q1185115", nodeB: "wd:Q5465" }
  ]
});

const capeTownGraph3 = JSON.stringify({
  nodes: [
    { id: "wd:Q5465", label: "Cape Town3", isTarget: true },
    { id: "wd:Q1185115", label: "City of Cape Town" },
    { id: "wd:Q1718867", label: "Lion's Head" },
    { id: "wd:Q531909", label: "Table Bay" },
    { id: "wd:Q3642248", label: "Green Point Lighthouse" },
    { id: "wd:Q192493", label: "Robben Island" },
    { id: "wd:Q3643705", label: "Robben Island Lighthouse" },
    { id: "wd:Q227807", label: "South African Astronomical Observatory" },
    { id: "wd:Q213360", label: "Table Mountain" }
  ],
  edges: [
    { nodeA: "wd:Q1718867", nodeB: "wd:Q5465" }, { nodeA: "wd:Q531909", nodeB: "wd:Q5465" },
    { nodeA: "wd:Q3642248", nodeB: "wd:Q1185115" }, { nodeA: "wd:Q192493", nodeB: "wd:Q1185115" },
    { nodeA: "wd:Q3643705", nodeB: "wd:Q1185115" }, { nodeA: "wd:Q227807", nodeB: "wd:Q1185115" },
    { nodeA: "wd:Q213360", nodeB: "wd:Q1185115" }, { nodeA: "wd:Q1185115", nodeB: "wd:Q5465" }
  ]
});

const CANDIDATES: CityPin[] = [
  {
    id: 1, name: 'Cape Town', lat: -33.9249, lng: 18.4241, probability: 82,
    label: 'Cape Town (82%)', description: 'Capital of South Africa', imageUrl: '', wikiUrl: '',
    summary: 'High confidence based on your description of a flat-topped mountain overlooking a bay, combined with a highly recognizable coastal prison island nearby. The convergence of oceanic currents also matches the climate details you provided, strongly pointing toward the Western Cape region.',
    graph: capeTownGraph1
  },
  {
    id: 2, name: 'Sydney', lat: -33.8688, lng: 151.2093, probability: 12,
    label: 'Sydney (12%)', description: 'Capital of New South Wales', imageUrl: '', wikiUrl: '',
    summary: 'Secondary match. While the coastal elements and prominent bays align somewhat with your input, the lack of specific mountainous topography in your description reduces the likelihood.',
    graph: capeTownGraph2
  },
  {
    id: 3, name: 'San Francisco', lat: 37.7749, lng: -122.4194, probability: 6,
    label: 'San Francisco (6%)', description: 'Cultural center in California', imageUrl: '', wikiUrl: '',
    summary: 'Lower probability. The presence of a bay and prison island (Alcatraz) share similarities, but architectural cues heavily differ.',
    graph: capeTownGraph3
  },
];

type Position = {
  x: number;
  y: number;
};

type DraggablePanelProps = {
  children: React.ReactNode;
  initialPosition: Position;
  className?: string;
};

// --- Simple Draggable Wrapper ---
function DraggablePanel({ children, initialPosition, className }: DraggablePanelProps) {
  const [pos, setPos] = useState(initialPosition);
  const dragRef = useRef<{ startX: number; startY: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX - pos.x, startY: e.clientY - pos.y };
  };
  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragRef.current) setPos({ x: e.clientX - dragRef.current.startX, y: e.clientY - dragRef.current.startY });
  };
  const handlePointerUp = (e: React.PointerEvent) => {
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    dragRef.current = null;
  };

  return (
    <div
      className={`absolute ${className}`}
      style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
    >
      <div
        onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp}
        className="h-6 w-full cursor-grab active:cursor-grabbing bg-transparent absolute top-0 left-0 z-50 flex items-center justify-center rounded-t-[24px]"
      >
        <div className="w-10 h-1 bg-[#676f9d]/50 rounded-full mt-2" />
      </div>
      <div className="pt-4 h-full w-full">{children}</div>
    </div>
  );
}

export default function ResultsPage() {
  const router = useRouter();

  const [activeCandidate, setActiveCandidate] = useState(CANDIDATES[0]);
  const [isGraphExpanded, setIsGraphExpanded] = useState(true);
  const [isAnalysisExpanded, setIsAnalysisExpanded] = useState(true);

  // Text Expansion State
  const [isTextExpanded, setIsTextExpanded] = useState(false);
  const textIsLong = activeCandidate.summary.length > 100;

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#ffffff] font-sans">

      {/* Top Navigation Bar */}
      <div className="flex items-center shrink-0 px-6 py-4 border-b border-[#676f9d]/20 bg-[#ffffff] z-50 shadow-sm relative">
        <button
          onClick={() => router.push('/')}
          className="rounded-full border border-[#676f9d]/40 bg-transparent px-5 py-2 text-sm font-semibold text-[#424769] transition-colors hover:bg-[#676f9d]/10"
        >
          ← New query
        </button>
        <span className="ml-5 text-xl font-extrabold tracking-tight text-[#2d3250]">GraphGuessr</span>
      </div>

      <div className="flex-1 relative w-full h-full overflow-hidden bg-[#2d3250]">

        {/* Background Layer: Map */}
        <div className="absolute inset-0 z-0">
          <GlobeMap pins={CANDIDATES} activePinId={activeCandidate.id} onPinClick={setActiveCandidate} />
        </div>

        {/* --- Draggable Left Panel (Analysis) --- */}
        {!isAnalysisExpanded ? (
          <button
            onClick={() => setIsAnalysisExpanded(true)}
            className="absolute left-6 top-10 z-10 flex h-14 w-14 items-center justify-center rounded-full border border-[#676f9d]/40 bg-[#2d3250]/90 text-2xl shadow-lg backdrop-blur-md transition-transform hover:scale-110"
          >
            📝
          </button>
        ) : (
          <DraggablePanel initialPosition={{ x: 24, y: 40 }} className="z-10 w-[400px]">
            <div className="rounded-[24px] border border-[#676f9d]/30 bg-[#2d3250]/95 p-6 backdrop-blur-xl shadow-[0_12px_40px_rgba(0,0,0,0.3)] flex flex-col gap-5">
              <div className="flex justify-between items-center mb-1">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-[#f9b17a] animate-pulse" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#f9b17a]">AI Analysis</h3>
                </div>
                <button onClick={() => setIsAnalysisExpanded(false)} className="text-[#676f9d] hover:text-[#ffffff]">✕</button>
              </div>

              {/* Fixed Height Text Container */}
              <div className="min-h-[60px]">
                <p className={`text-sm leading-relaxed text-[#ffffff]/90 transition-all ${isTextExpanded ? '' : 'line-clamp-3'}`}>
                  {activeCandidate.summary}
                </p>
                {textIsLong && (
                  <button onClick={() => setIsTextExpanded(!isTextExpanded)} className="text-xs font-bold text-[#f9b17a] mt-1 hover:underline">
                    {isTextExpanded ? 'Collapse' : '... Expand all'}
                  </button>
                )}
              </div>

              <div className="h-px w-full bg-[#676f9d]/30" />

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#676f9d] mb-3">Top Candidates</h3>
                <div className="flex flex-col gap-2">
                  {CANDIDATES.map((candidate, index) => {
                    const isActive = activeCandidate.id === candidate.id;
                    return (
                      <button
                        key={candidate.id} onClick={() => { setActiveCandidate(candidate); setIsTextExpanded(false); }}
                        className={`group relative flex items-center justify-between overflow-hidden rounded-xl border p-3 text-left transition-all duration-200 ${
                          isActive ? 'border-[#f9b17a] bg-[#f9b17a]/10 shadow-[0_0_15px_rgba(249,177,122,0.15)]' : 'border-[#676f9d]/20 bg-[#424769]/30 hover:border-[#676f9d]/60'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className={`text-sm font-black ${isActive ? 'text-[#f9b17a]' : 'text-[#676f9d]'}`}>{index + 1}</span>
                          <span className={`text-sm font-bold ${isActive ? 'text-[#ffffff]' : 'text-[#ffffff]/70'}`}>{candidate.name}</span>
                        </div>
                        <span className={`text-xs font-bold ${isActive ? 'text-[#f9b17a]' : 'text-[#676f9d]'}`}>{candidate.probability}%</span>
                        <div className={`absolute bottom-0 left-0 h-1 transition-all duration-500 ${isActive ? 'bg-[#f9b17a]/50' : 'bg-[#676f9d]/20'}`} style={{ width: `${candidate.probability}%` }} />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </DraggablePanel>
        )}

        {/* --- Draggable Right Panel (Graph) --- */}
        {!isGraphExpanded ? (
          <button
            onClick={() => setIsGraphExpanded(true)}
            className="absolute right-6 bottom-10 z-10 flex h-14 w-14 items-center justify-center rounded-full border border-[#676f9d]/40 bg-[#2d3250]/90 text-2xl shadow-lg backdrop-blur-md transition-transform hover:scale-110"
          >
            ⎈
          </button>
        ) : (
          <DraggablePanel initialPosition={{ x: 500, y: 150 }} className="z-10">
            <div className="flex flex-col overflow-hidden rounded-[24px] border border-[#676f9d]/30 bg-[#2d3250]/95 backdrop-blur-xl shadow-[0_12px_40px_rgba(0,0,0,0.3)] resize-both min-w-[300px] min-h-[300px]" style={{ width: '450px', height: '400px' }}>

              <div className="flex items-center justify-between border-b border-[#676f9d]/30 bg-[#424769]/50 px-5 py-3 pt-6">
                <div className="flex items-center gap-2">
                  <span className="text-[#f9b17a]">⎈</span>
                  <h3 className="text-sm font-bold text-[#ffffff]">Relational Graph</h3>
                </div>
                <button onClick={() => setIsGraphExpanded(false)} className="text-[#676f9d] hover:text-[#ffffff] z-50">✕</button>
              </div>

              {/* Because resize-both is on the parent, this 100% height container stretches automatically */}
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