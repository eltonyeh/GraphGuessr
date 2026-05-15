'use client';

import type { CityPin } from '../components/GlobeMap';

export interface SavedResult {
  query: string;
  candidates: CityPin[];
  savedAt: string;
}

const PREFIX = 'nlp_result:';

function normalizeQuery(q: string): string {
  return q.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function saveResult(query: string, candidates: CityPin[]): void {
  if (typeof window === 'undefined') return;
  try {
    const entry: SavedResult = { query, candidates, savedAt: new Date().toISOString() };
    localStorage.setItem(PREFIX + normalizeQuery(query), JSON.stringify(entry));
  } catch (e) {
    console.warn('resultCache: failed to save', e);
  }
}

export function loadResult(query: string): SavedResult | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PREFIX + normalizeQuery(query));
    return raw ? (JSON.parse(raw) as SavedResult) : null;
  } catch {
    return null;
  }
}

export function exportResult(query: string, candidates: CityPin[]): void {
  const data = { version: 1, query, candidates, exportedAt: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `graphguessr-${normalizeQuery(query).slice(0, 50).replace(/\s+/g, '-')}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportFile(text: string): { query: string; candidates: CityPin[] } | null {
  try {
    const data = JSON.parse(text);
    if (typeof data.query !== 'string' || !Array.isArray(data.candidates)) return null;
    return { query: data.query, candidates: data.candidates as CityPin[] };
  } catch {
    return null;
  }
}
