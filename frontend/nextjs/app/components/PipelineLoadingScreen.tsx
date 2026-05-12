'use client';

import { useEffect, useState } from 'react';
import GlobeVisualization from './GlobeVisualization';
import {
  CANDIDATE_PHASE_ORDER,
  type PhaseKey,
  type ProgressState,
} from '../lib/usePipelineProgress';

interface Props {
  query: string;
  progress: ProgressState;
  onCancel?: () => void;
}

const GLOBAL_PHASE_ORDER: PhaseKey[] = [
  'phase_0', 'phase_1', 'phase_1_5', 'phase_2',
  'db_ego_spatial', 'phase_2_5', 'db_pathfinding', 'phase_3',
];

const PHASE_LABEL: Record<PhaseKey, string> = {
  phase_0: 'Understanding your description',
  phase_1: 'Generating hallmark landmarks',
  phase_1_5: 'Resolving Wikidata identities',
  phase_2: 'Mapping spatial ontology',
  db_ego_spatial: 'Querying Wikidata for context',
  phase_2_5: 'Pruning spatial neighbours',
  db_pathfinding: 'Finding paths between landmarks',
  phase_3: 'Assembling the graph',
};

// Median seconds per phase from test_pipeline.py [PERFORMANCE METRICS].
// Recalibrate after running `python -m routes.test_pipeline` a few times.
const PHASE_BASELINE_SECONDS: Record<PhaseKey, number> = {
  phase_0: 2.5,
  phase_1: 3.0,
  phase_1_5: 2.5,
  phase_2: 3.0,
  db_ego_spatial: 4.5,
  phase_2_5: 1.5,
  db_pathfinding: 6.0,
  phase_3: 1.0,
};

const TOTAL_BASELINE = Object.values(PHASE_BASELINE_SECONDS).reduce((a, b) => a + b, 0);
const CANDIDATE_SLOTS = 3;

type RowState = 'pending' | 'current' | 'done';

function deriveRowStates(progress: ProgressState): Record<PhaseKey, RowState> {
  const inferred = progress.inferredCandidates;
  const cohortSize = inferred?.length ?? CANDIDATE_SLOTS;
  const activeCohort = inferred ? inferred.filter(c => !progress.candidateFailed[c.idx]) : [];
  const cohortIdxs = activeCohort.map(c => c.idx);

  const out: Record<PhaseKey, RowState> = {} as Record<PhaseKey, RowState>;

  out.phase_0 = progress.globalDone.phase_0
    ? 'done'
    : progress.globalPhase === 'phase_0' ? 'current' : 'pending';

  for (const phase of CANDIDATE_PHASE_ORDER) {
    if (!progress.globalDone.phase_0) {
      out[phase] = 'pending';
      continue;
    }

    if (cohortSize === 0 || cohortIdxs.length === 0) {
      out[phase] = 'pending';
      continue;
    }

    let doneCount = 0;
    let startedCount = 0;
    for (const idx of cohortIdxs) {
      const cp = progress.candidatePhases[idx];
      if (progress.candidateDone[idx]) {
        doneCount++;
        startedCount++;
        continue;
      }
      if (!cp) continue;
      const cpIdx = CANDIDATE_PHASE_ORDER.indexOf(cp.phase);
      const thisIdx = CANDIDATE_PHASE_ORDER.indexOf(phase);
      if (cpIdx > thisIdx || (cpIdx === thisIdx && cp.status === 'complete')) doneCount++;
      if (cpIdx >= thisIdx) startedCount++;
    }

    if (doneCount >= cohortIdxs.length) out[phase] = 'done';
    else if (startedCount > 0) out[phase] = 'current';
    else out[phase] = 'pending';
  }

  return out;
}

function formatSeconds(s: number): string {
  if (s < 1) return '<1s';
  if (s < 60) return `${Math.round(s)}s`;
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return `${m}m ${r}s`;
}

export default function PipelineLoadingScreen({ query, progress, onCancel }: Props) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const elapsedSec = Math.max(0, (now - progress.startedAt) / 1000);
  const rowStates = deriveRowStates(progress);

  const completedCount = GLOBAL_PHASE_ORDER.filter(p => rowStates[p] === 'done').length;
  const macroPct = Math.min(100, Math.round((completedCount / GLOBAL_PHASE_ORDER.length) * 100));

  const overrun = elapsedSec > TOTAL_BASELINE * 2;
  const remaining = Math.max(0, TOTAL_BASELINE - elapsedSec);

  const inferred = progress.inferredCandidates;
  type Slot = { idx: number; name: string } | null;
  const slots: Slot[] = inferred
    ? [...inferred, ...Array(Math.max(0, CANDIDATE_SLOTS - inferred.length)).fill(null)]
    : Array(CANDIDATE_SLOTS).fill(null);

  return (
    <div className="relative flex h-screen w-full items-center justify-center overflow-hidden bg-[#2d3250]">
      <div
        className="pointer-events-none absolute inset-0 scale-110 opacity-40"
        aria-hidden
      >
        <GlobeVisualization />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,_transparent_0%,_#2d3250_85%)]" />

      <div className="relative z-10 w-full max-w-2xl px-6">
        <div className="rounded-2xl border border-[#676f9d]/30 bg-[#2d3250]/70 p-8 shadow-[0_20px_60px_rgba(0,0,0,0.4)] backdrop-blur-xl">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 animate-pulse rounded-full bg-[#f9b17a]" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#f9b17a]">
                  GraphGuessr
                </h2>
              </div>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white">
                Building your knowledge graph
              </h1>
              {query && (
                <p className="mt-2 line-clamp-2 text-sm text-[#a9b5df]">
                  &ldquo;{query}&rdquo;
                </p>
              )}
            </div>
            {onCancel && (
              <button
                onClick={onCancel}
                className="shrink-0 rounded-full border border-[#676f9d]/40 px-3 py-1 text-xs font-semibold text-[#a9b5df] transition-colors hover:border-[#f9b17a] hover:text-[#f9b17a]"
              >
                Cancel
              </button>
            )}
          </div>

          <ul className="mt-6 flex flex-col gap-2">
            {GLOBAL_PHASE_ORDER.map(phase => {
              const s = rowStates[phase];
              return (
                <li
                  key={phase}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 transition-colors ${
                    s === 'current' ? 'bg-[#424769]/40' : ''
                  }`}
                >
                  <PhaseIcon state={s} />
                  <span
                    className={`flex-1 text-sm ${
                      s === 'done'
                        ? 'text-white'
                        : s === 'current'
                          ? 'font-semibold text-white'
                          : 'text-[#676f9d]'
                    }`}
                  >
                    {PHASE_LABEL[phase]}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="mt-6">
            <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-wider text-[#676f9d]">
              <span>Top candidates</span>
              <span>
                {Object.keys(progress.candidateDone).length}/{inferred?.length ?? CANDIDATE_SLOTS} ready
              </span>
            </div>
            <div className="flex flex-col gap-2">
              {slots.map((slot, i) => (
                <CandidateRow key={i} slot={slot} progress={progress} />
              ))}
            </div>
          </div>

          <div className="mt-6">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#676f9d]/20">
              <div
                className="h-full bg-[#f9b17a] transition-all duration-500"
                style={{ width: `${macroPct}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-[#a9b5df]">
              <span>Elapsed {formatSeconds(elapsedSec)}</span>
              <span>
                {overrun
                  ? 'Taking longer than usual — almost there…'
                  : `~${formatSeconds(remaining)} remaining`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PhaseIcon({ state }: { state: RowState }) {
  if (state === 'done') {
    return (
      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#f9b17a] text-[#2d3250]">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </div>
    );
  }
  if (state === 'current') {
    return (
      <div className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-[#676f9d]/30 border-t-[#f9b17a]" />
    );
  }
  return <div className="h-5 w-5 shrink-0 rounded-full border-2 border-[#676f9d]/40" />;
}

function CandidateRow({
  slot,
  progress,
}: {
  slot: { idx: number; name: string } | null;
  progress: ProgressState;
}) {
  if (!slot) {
    return (
      <div className="h-12 animate-pulse rounded-lg border border-[#676f9d]/20 bg-[#676f9d]/10" />
    );
  }

  const done = progress.candidateDone[slot.idx];
  const failed = progress.candidateFailed[slot.idx];
  const current = progress.candidatePhases[slot.idx];

  const candidateProgress = (() => {
    if (done) return 1;
    if (failed) return 0;
    if (!current) return 0;
    const idx = CANDIDATE_PHASE_ORDER.indexOf(current.phase);
    if (idx < 0) return 0;
    const base = idx / CANDIDATE_PHASE_ORDER.length;
    const bonus = current.status === 'complete' ? 1 / CANDIDATE_PHASE_ORDER.length : 0;
    return Math.min(1, base + bonus);
  })();

  return (
    <div
      className={`flex items-center gap-3 rounded-lg border px-3 py-2 transition-colors ${
        done
          ? 'border-[#f9b17a]/70 bg-[#f9b17a]/10'
          : failed
            ? 'border-[#676f9d]/20 bg-[#424769]/20 opacity-50'
            : 'border-[#676f9d]/30 bg-[#424769]/30'
      }`}
    >
      <div className="flex h-6 w-6 shrink-0 items-center justify-center text-xs font-black">
        {done ? (
          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#f9b17a] text-[#2d3250]">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
        ) : failed ? (
          <span className="text-[#676f9d]">✕</span>
        ) : (
          <span className="text-[#676f9d]">{slot.idx + 1}</span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`truncate text-sm font-semibold ${
              done ? 'text-white' : failed ? 'text-[#a9b5df]' : 'text-white/90'
            }`}
          >
            {slot.name}
          </span>
          <span className="shrink-0 text-[10px] uppercase tracking-wider text-[#676f9d]">
            {done ? 'Ready' : failed ? "Couldn't resolve" : current ? PHASE_LABEL[current.phase] : 'Queued'}
          </span>
        </div>
        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[#676f9d]/20">
          <div
            className={`h-full transition-all duration-500 ${
              done ? 'bg-[#f9b17a]' : failed ? 'bg-[#676f9d]/40' : 'bg-[#f9b17a]/70'
            }`}
            style={{ width: `${Math.round(candidateProgress * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
