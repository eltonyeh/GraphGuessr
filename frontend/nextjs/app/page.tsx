'use client';

import { useState , useRef, useEffect  } from 'react';
import NatureLanguagePrompt from './components/NatureLanguagePrompt';
import ResultBlock from './components/ResultBlock';

export default function Home() {
  const [input, setInput] = useState('');
  const [response, setResponse] = useState<{
    received_message: string;
    sparql: string;
    graph: string;
    answer: string;
    status: string;
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const resultRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
  if (!response) return;

    setTimeout(() => {
      resultRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
    }, 0);

  }, [response]);


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!input.trim()) {
      setError('Please enter a message');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await fetch('http://localhost:8080/nlp/prompt', {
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
    <div
      className={`
        min-h-screen pb-40
        bg-gradient-to-br from-blue-50 to-indigo-100
        flex flex-col items-center gap-6
        ${response ? 'pt-16' : 'justify-center'}
      `}
    >

      <NatureLanguagePrompt
        input={input}
        response={response}
        loading={loading}
        error={error}
        onInputChange={setInput}
        onSubmit={handleSubmit}
      />

      
      {response && (
        <ResultBlock response={response} ref={resultRef}/>
      )}

    </div>
  );
}