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
function DraggablePanel({ children, initialPosition, className }: DraggablePanelProps) {
  const [pos, setPos] = useState(initialPosition);
  const dragRef = useRef<{ startX: number; startY: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX - pos.x,
      startY: e.clientY - pos.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragRef.current) {
      setPos({
        x: e.clientX - dragRef.current.startX,
        y: e.clientY - dragRef.current.startY,
      });
    }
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
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="h-6 w-full cursor-grab active:cursor-grabbing absolute top-0 left-0 z-50 flex items-center justify-center"
      >
        <div className="w-10 h-1 bg-[#676f9d]/50 rounded-full mt-2" />
      </div>
      <div className="pt-4 h-full w-full">{children}</div>
    </div>
  );
}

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
        console.log('Received from backend:', JSON.parse(data.candidates)[0]);
        setCandidates(JSON.parse(data.candidates));
        setActiveCandidate(JSON.parse(data.candidates)[0]);
      })
      .catch(() => setError('Failed to fetch'));
  }, []);

  // --- Loading / Error Guards ---
  if (error) {
    return <div className="p-10 text-red-500">{error}</div>;
  }

  if (!activeCandidate) {
    return <div className="p-10 text-white">Loading...</div>;
  }
  console.log(activeCandidate.graph);
  const textIsLong = activeCandidate.summary.length > 100;

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#ffffff] font-sans">

      {/* Top Bar */}
      <div className="flex items-center px-6 py-4 border-b border-[#676f9d]/20 bg-white shadow-sm">
        <button
          onClick={() => router.push('/')}
          className="rounded-full border px-5 py-2 text-sm"
        >
          ← New query
        </button>
        <span className="ml-5 text-xl font-bold">GraphGuessr</span>
      </div>

      <div className="flex-1 relative bg-[#2d3250]">

        {/* Map */}
        <div className="absolute inset-0">
          <GlobeMap
            pins={candidates}
            activePinId={activeCandidate.id}
            onPinClick={setActiveCandidate}
          />
        </div>

        {/* --- Analysis Panel --- */}
        {isAnalysisExpanded && (
          <DraggablePanel initialPosition={{ x: 24, y: 40 }} className="z-10 w-[400px]">
            <div className="bg-[#2d3250]/95 p-6 rounded-xl text-white">

              <div className="flex justify-between mb-2">
                <h3 className="text-sm font-bold">AI Analysis</h3>
                <button onClick={() => setIsAnalysisExpanded(false)}>✕</button>
              </div>

              <p className={`${isTextExpanded ? '' : 'line-clamp-3'}`}>
                {activeCandidate.summary}
              </p>

              {textIsLong && (
                <button
                  onClick={() => setIsTextExpanded(!isTextExpanded)}
                  className="text-xs mt-2 underline"
                >
                  {isTextExpanded ? 'Collapse' : 'Expand'}
                </button>
              )}

              <hr className="my-4 border-[#676f9d]/30" />

              <div>
                {candidates.map((c, i) => {
                  const isActive = c.id === activeCandidate.id;

                  return (
                    <button
                      key={c.id}
                      onClick={() => {
                        setActiveCandidate(c);
                        setIsTextExpanded(false);
                      }}
                      className={`w-full flex justify-between p-2 rounded ${
                        isActive ? 'bg-[#f9b17a]/20' : ''
                      }`}
                    >
                      <span>{i + 1}. {c.name}</span>
                      <span>{c.probability}%</span>
                    </button>
                  );
                })}
              </div>

            </div>
          </DraggablePanel>
        )}

        {/* --- Graph Panel --- */}
        {isGraphExpanded && (
          <DraggablePanel initialPosition={{ x: 500, y: 150 }} className="z-10">
            <div className="bg-white rounded-xl overflow-hidden w-[450px] h-[400px]">

              <div className="flex justify-between p-3 bg-gray-100">
                <span>Graph</span>
                <button onClick={() => setIsGraphExpanded(false)}>✕</button>
              </div>

              <div className="w-full h-full">
                <KnowledgeGraph graph={activeCandidate.graph} />
              </div>

            </div>
          </DraggablePanel>
        )}

      </div>
    </div>
  );
}