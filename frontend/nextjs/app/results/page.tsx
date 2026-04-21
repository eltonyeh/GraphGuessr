'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ResultBlock from '../components/ResultBlock';
import GlobeMap from '../components/GlobeMap';
import KnowledgeGraph from '../components/KnowledgeGraph';

import { API_URL } from '../config';

type Response = {
  received_message: string;
  sparql: string;
  graph: string;
  answer: string;
  status: string;
};

export default function ResultsPage() {
  const router = useRouter();
  const [response, setResponse] = useState<Response | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`${API_URL}/nlp/prompt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '' }),
    })
      .then((res) => res.json())
      .then(setResponse)
      .catch(() => setError('Failed to fetch'));
  }, []);

  return (
    <div className="flex flex-col h-screen overflow-hidden" style={{ background: '#060614' }}>
      <div
        className="flex items-center shrink-0 px-5 py-3 border-b"
        style={{ background: '#0b0b1f', borderColor: '#1e1e3a' }}
      >
        <button
          type="button"
          onClick={() => router.push('/')}
          className="rounded-lg border px-3 py-1.5 text-sm transition-colors"
          style={{
            borderColor: '#2e2e50',
            background: '#13132a',
            color: '#a0a8c8',
          }}
          onMouseEnter={(e) =>
            (e.currentTarget.style.background = '#1c1c38')
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.background = '#13132a')
          }
        >
          ← New query
        </button>
        <span
          className="ml-4 text-sm font-medium tracking-wide"
          style={{ color: '#5a6080' }}
        >
          GraphGuessr
        </span>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="w-1/2 relative overflow-hidden">
          <GlobeMap />
        </div>

        <div className="w-px shrink-0" style={{ background: '#1e1e3a' }} />

        <div className="w-1/2 overflow-y-auto p-8 bg-gray-100">
          {response?.graph && (
            <KnowledgeGraph graph={response.graph} />
          )}
          {/* {error && (
            <div className="rounded-lg bg-red-50 p-3 text-red-700 mb-4">
              {error}
            </div>
          )}

          {response ? (
            <ResultBlock response={response} ref={null} />
          ) : (
            !error && (
              <div className="flex items-center justify-center h-full">
                <div className="text-center text-gray-400">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-400 mx-auto mb-3" />
                  <p>Loading results…</p>
                </div>
              </div>
            )
          )} */}
        </div>
      </div>
    </div>
  );
}
