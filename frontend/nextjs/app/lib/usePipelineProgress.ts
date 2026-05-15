'use client';

import { useEffect, useState } from 'react';
import { API_URL } from '../config';
import type { CityPin } from '../components/GlobeMap';
import { loadResult, saveResult } from './resultCache';

export type PhaseKey =
  | 'phase_0'
  | 'phase_1'
  | 'phase_1_5'
  | 'phase_2'
  | 'db_ego_spatial'
  | 'phase_2_5'
  | 'db_pathfinding'
  | 'phase_3';

export const CANDIDATE_PHASE_ORDER: PhaseKey[] = [
  'phase_1', 'phase_1_5', 'phase_2',
  'db_ego_spatial', 'phase_2_5', 'db_pathfinding', 'phase_3',
];

export interface InferredCandidate {
  idx: number;
  name: string;
}

export interface ProgressState {
  globalPhase: PhaseKey | null;
  globalDone: Partial<Record<PhaseKey, boolean>>;
  inferredCandidates: InferredCandidate[] | null;
  candidatePhases: Record<number, { phase: PhaseKey; status: 'started' | 'complete' }>;
  candidateDone: Record<number, CityPin>;
  candidateFailed: Record<number, string>;
  finalCandidates: CityPin[] | null;
  error: string | null;
  startedAt: number;
}

interface PhaseEventPayload {
  scope: 'global' | 'candidate';
  phase: PhaseKey;
  status: 'started' | 'complete';
  elapsed_ms: number;
  candidate_idx?: number;
}

const INITIAL_STATE: ProgressState = {
  globalPhase: null,
  globalDone: {},
  inferredCandidates: null,
  candidatePhases: {},
  candidateDone: {},
  candidateFailed: {},
  finalCandidates: null,
  error: null,
  startedAt: 0,
};

export function usePipelineProgress(query: string): ProgressState {
  const [state, setState] = useState<ProgressState>(() => ({ ...INITIAL_STATE, startedAt: Date.now() }));

  useEffect(() => {
    if (!query) return;

    const cached = loadResult(query);
    if (cached) {
      setState({ ...INITIAL_STATE, startedAt: Date.now(), finalCandidates: cached.candidates });
      return;
    }

    const controller = new AbortController();
    const startedAt = Date.now();
    setState({ ...INITIAL_STATE, startedAt });

    (async () => {
      try {
        const res = await fetch(`${API_URL}/nlp/prompt`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
          body: JSON.stringify({ message: query }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error(`HTTP ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let sepIdx: number;
          while ((sepIdx = buffer.indexOf('\n\n')) !== -1) {
            const frame = buffer.slice(0, sepIdx);
            buffer = buffer.slice(sepIdx + 2);
            handleFrame(frame, setState, query);
          }
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        const message = err instanceof Error ? err.message : String(err);
        setState(s => ({ ...s, error: message }));
      }
    })();

    return () => {
      controller.abort();
    };
  }, [query]);

  return state;
}

function handleFrame(frame: string, setState: React.Dispatch<React.SetStateAction<ProgressState>>, query: string) {
  let eventName = 'message';
  let dataLine = '';
  for (const line of frame.split('\n')) {
    if (line.startsWith('event:')) eventName = line.slice(6).trim();
    else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
  }
  if (!dataLine) return;

  let payload: unknown;
  try {
    payload = JSON.parse(dataLine);
  } catch {
    return;
  }

  setState(s => applyEvent(s, eventName, payload, query));
}

function applyEvent(state: ProgressState, event: string, payload: unknown, query: string): ProgressState {
  switch (event) {
    case 'phase': {
      const p = payload as PhaseEventPayload;
      if (p.scope === 'global') {
        return {
          ...state,
          globalPhase: p.phase,
          globalDone: p.status === 'complete'
            ? { ...state.globalDone, [p.phase]: true }
            : state.globalDone,
        };
      }
      if (p.candidate_idx === undefined) return state;
      return {
        ...state,
        candidatePhases: {
          ...state.candidatePhases,
          [p.candidate_idx]: { phase: p.phase, status: p.status },
        },
      };
    }

    case 'inferred_candidates': {
      const p = payload as { candidates: InferredCandidate[] };
      return { ...state, inferredCandidates: p.candidates };
    }

    case 'candidate_done': {
      const p = payload as { idx: number; candidate: CityPin };
      return {
        ...state,
        candidateDone: { ...state.candidateDone, [p.idx]: p.candidate },
      };
    }

    case 'candidate_failed': {
      const p = payload as { idx: number; name: string; reason: string };
      return {
        ...state,
        candidateFailed: { ...state.candidateFailed, [p.idx]: p.reason || 'Unknown error' },
      };
    }

    case 'complete': {
      const p = payload as { candidates: CityPin[] };
      const candidates = p.candidates ?? [];
      saveResult(query, candidates);
      return { ...state, finalCandidates: candidates };
    }

    case 'error': {
      const p = payload as { reason?: string };
      return { ...state, error: p.reason || 'Pipeline failed' };
    }

    default:
      return state;
  }
}
