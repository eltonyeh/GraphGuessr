'use client';

import { useState, useEffect, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import GlobeMap, { CityPin } from '../components/GlobeMap';
import PipelineLoadingScreen from '../components/PipelineLoadingScreen';
import { usePipelineProgress } from '../lib/usePipelineProgress';
import type { EnrichedGraph, EnrichedNode } from '../components/MapKnowledgeGraph';
import { fetchNodeMetadata } from '../lib/wikidataCoords';
import type { GraphEdge } from '../lib/graphPath';
import { exportResult } from '../lib/resultCache';

const MenuIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="3" y1="6" x2="21" y2="6"></line>
    <line x1="3" y1="12" x2="21" y2="12"></line>
    <line x1="3" y1="18" x2="21" y2="18"></line>
  </svg>
);

function ResultsPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = searchParams.get('q') ?? '';

  const [activePinId, setActivePinId] = useState<number | null>(null);
  const [enrichedGraphs, setEnrichedGraphs] = useState<Record<number, EnrichedGraph>>({});

  const [isAnalysisExpanded, setIsAnalysisExpanded] = useState(true);
  const [isTextExpanded, setIsTextExpanded] = useState(false);
  const [refinePrompt, setRefinePrompt] = useState('');

  const [cameraTrigger, setCameraTrigger] = useState(0);

  const progress = usePipelineProgress(query);

  const candidates = useMemo<CityPin[]>(
    () => progress.finalCandidates ?? [],
    [progress.finalCandidates],
  );
  
  const activeCandidate = useMemo(() => {
    return candidates.find((c) => c.id === activePinId) ?? candidates[0] ?? null;
  }, [candidates, activePinId]);

  const error = progress.error
    ? `Error: ${progress.error}`
    : progress.finalCandidates && progress.finalCandidates.length === 0
      ? 'No candidate locations could be resolved. Try a more specific description.'
      : null;

  useEffect(() => {
    if (candidates.length === 0) return;
    let cancelled = false;
    (async () => {
      const out: Record<number, EnrichedGraph> = {};
      for (const c of candidates) {
        try {
          const raw: { nodes: { id: string; label: string; isTarget?: boolean }[]; edges: GraphEdge[] } =
            typeof c.graph === 'string' ? JSON.parse(c.graph) : c.graph;

          const qids = raw.nodes.map((n) => n.id);
          const metadata = await fetchNodeMetadata(qids);
          const enrichedNodes: EnrichedNode[] = [];

          for (const n of raw.nodes) {
            const key = n.id.startsWith('wd:') ? n.id : `wd:${n.id}`;
            const meta = metadata.get(key);
            const coord = meta?.coord;
            const imageUrl = meta?.imageUrl || (n.isTarget ? c.imageUrl : undefined);
            const description = meta?.description || (n.isTarget ? c.description : undefined);

            if (coord) {
              enrichedNodes.push({ ...n, lng: coord[0], lat: coord[1], imageUrl, description });
            } else if (n.isTarget) {
              enrichedNodes.push({ ...n, lng: c.lng, lat: c.lat, imageUrl, description });
            }
          }

          const validIds = new Set(enrichedNodes.map((n) => n.id));
          const enrichedEdges = raw.edges.filter((e) => validIds.has(e.nodeA) && validIds.has(e.nodeB));
          out[c.id] = { nodes: enrichedNodes, edges: enrichedEdges };
        } catch (e) {
          console.error(`Failed to parse graph for candidate ${c.name}:`, e);
        }
      }
      if (!cancelled) setEnrichedGraphs(out);
    })();
    return () => {
      cancelled = true;
    };
  }, [candidates]);

  const handleCandidateSelect = (c: CityPin) => {
    setActivePinId(c.id);
    setCameraTrigger(prev => prev + 1);
    setIsAnalysisExpanded(true);
    setIsTextExpanded(false);
  };

  const handleMapBackgroundClick = () => {
    if (activePinId !== null || isAnalysisExpanded) {
      setActivePinId(null);
      setCameraTrigger(prev => prev + 1);
      setIsAnalysisExpanded(false);
    }
  };

  const handleRefineSend = () => {
    window.location.reload();
  };

  if (error) return <div className="p-10 text-red-500">{error}</div>;

  if (candidates.length === 0) {
    return (
      <PipelineLoadingScreen
        query={query}
        progress={progress}
        onCancel={() => router.push('/')}
      />
    );
  }

  const textIsLong = (activeCandidate?.summary?.length || activeCandidate?.description?.length || 0) > 150;
  
  const mapLeftPadding = isAnalysisExpanded ? 480 : 80;

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#ffffff] font-sans">

      <div className="flex items-center px-6 py-4 border-b border-[#676f9d]/20 bg-white shadow-sm z-50 relative shrink-0">
        <button
          onClick={() => router.push('/')}
          className="rounded-full border border-[#676f9d]/40 bg-transparent px-5 py-2 text-sm font-semibold text-[#424769] transition-colors hover:bg-[#676f9d]/10"
        >
          ← New query
        </button>
        <span className="ml-5 text-xl font-extrabold tracking-tight text-[#2d3250]">GraphGuessr</span>
        <div className="ml-auto">
          <button
            onClick={() => exportResult(query, candidates)}
            className="rounded-full border border-[#676f9d]/40 bg-transparent px-5 py-2 text-sm font-semibold text-[#424769] transition-colors hover:bg-[#676f9d]/10"
          >
            ↓ Export
          </button>
        </div>
      </div>

      <div className="flex-1 relative overflow-hidden bg-[#2d3250]">

        <div className="absolute inset-0 z-0">
          <GlobeMap
            pins={candidates}
            activePinId={activePinId}
            cameraTrigger={cameraTrigger}
            onPinClick={handleCandidateSelect}
            onMapClick={handleMapBackgroundClick}
            enrichedGraphs={enrichedGraphs}
            leftPadding={mapLeftPadding}
          />
        </div>

        {activeCandidate && (
          <button
            onClick={() => {
                setIsAnalysisExpanded(true);
                setCameraTrigger(prev => prev + 1);
            }}
            className={`absolute top-6 left-6 z-20 flex h-14 w-14 items-center justify-center rounded-full border border-[#676f9d]/40 bg-[#2d3250] text-[#f9b17a] shadow-[0_8px_20px_rgba(0,0,0,0.3)] transition-all duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] ${
              isAnalysisExpanded ? '-translate-x-[150%] opacity-0 pointer-events-none' : 'translate-x-0 opacity-100 pointer-events-auto'
            } hover:scale-110 hover:border-[#f9b17a]`}
            title="Show AI Analysis"
          >
            <MenuIcon />
          </button>
        )}

        {activeCandidate && (
          <aside
            className={`absolute top-0 bottom-0 left-0 z-30 w-[400px] flex flex-col bg-[#2d3250]/95 border-r border-[#676f9d]/30 text-white backdrop-blur-xl shadow-[12px_0_40px_rgba(0,0,0,0.3)] transition-transform duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] ${
              isAnalysisExpanded ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <div className="flex justify-between items-center px-6 pt-6 pb-4">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-[#f9b17a] animate-pulse" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#f9b17a]">
                  AI Analysis {activeCandidate ? `• ${activeCandidate.name}` : ''}
                </h3>
              </div>
              <button
                onClick={() => {
                    setIsAnalysisExpanded(false);
                    setCameraTrigger(prev => prev + 1);
                }}
                className="text-[#676f9d] transition-colors hover:text-[#ffffff]"
                title="Collapse sidebar"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 flex flex-col gap-5 pb-4 no-scrollbar">
              <div className="min-h-[60px]">
                <p className={`text-sm leading-relaxed text-[#ffffff]/90 transition-all ${isTextExpanded || !textIsLong ? '' : 'line-clamp-3'}`}>
                  {activeCandidate.summary || activeCandidate.description || "No analysis available for this location."}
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

            <div className="px-6 py-5 border-t border-[#676f9d]/30 bg-[#424769]/30 shrink-0">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#676f9d] mb-2">
                Refine your query
              </label>
              <p className="text-xs text-[#ffffff]/60 mb-3 leading-relaxed">
                Add more context about the location to narrow the analysis.
              </p>
              <textarea
                value={refinePrompt}
                onChange={(e) => setRefinePrompt(e.target.value)}
                placeholder="e.g. it's near a harbour with a lighthouse..."
                rows={3}
                className="w-full resize-none rounded-lg border border-[#676f9d]/30 bg-[#2d3250] px-3 py-2 text-sm text-white placeholder:text-[#676f9d] focus:border-[#f9b17a] focus:outline-none"
              />
              <button
                onClick={handleRefineSend}
                className="mt-3 w-full rounded-lg bg-[#f9b17a] px-4 py-2 text-sm font-bold text-[#2d3250] transition-colors hover:bg-[#f9b17a]/90"
              >
                Send
              </button>
            </div>
          </aside>
        )}

      </div>
    </div>
  );
}

export default function ResultsPage() {
  return (
    <Suspense>
      <ResultsPageInner />
    </Suspense>
  );
}