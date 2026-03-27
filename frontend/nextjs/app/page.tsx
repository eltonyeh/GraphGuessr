'use client';

import { useState } from 'react';
import NatureLanguagePrompt from './components/NatureLanguagePrompt';

export default function Home() {
  const [input, setInput] = useState('');
  const [response, setResponse] = useState<{ received_message: string; status: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!input.trim()) {
      setError('Please enter a message');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await fetch('http://localhost:8080/nlp/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: input }),
      });

      if (!res.ok) throw new Error('Failed to send message');

      const data = await res.json();
      setResponse(data);
      setInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <NatureLanguagePrompt
      input={input}
      response={response}
      loading={loading}
      error={error}
      onInputChange={setInput}
      onSubmit={handleSubmit}
    />
  );
}