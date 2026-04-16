'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import NatureLanguagePrompt from './components/NatureLanguagePrompt';

export default function Home() {
  const [input, setInput] = useState('');
  const router = useRouter();

  function handleSubmit() {
    router.push('/results');
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 p-8">
      <NatureLanguagePrompt
        value={input}
        onChange={setInput}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
