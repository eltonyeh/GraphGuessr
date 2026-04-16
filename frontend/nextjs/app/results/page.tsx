'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ResultBlock from '../components/ResultBlock';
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
    <div className="flex min-h-screen flex-col items-center bg-gray-100 p-8">
      <button
        type="button"
        onClick={() => router.push('/')}
        className="mb-4 self-start rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 hover:bg-gray-50"
      >
        &larr; New query
      </button>

      {error && (
        <div className="w-full max-w-4xl rounded-lg bg-red-50 p-3 text-red-700">
          {error}
        </div>
      )}

      {response && <ResultBlock response={response} ref={null as any} />}
    </div>
  );
}
