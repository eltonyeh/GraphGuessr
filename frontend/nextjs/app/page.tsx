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
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#ffffff] p-8 font-sans">

      <div className="mb-10 w-full max-w-3xl text-center">
        <h1 className="mb-4 text-5xl font-extrabold tracking-tight text-[#2d3250] sm:text-6xl">
          GraphGuessr
        </h1>
        <p className="mx-auto max-w-2xl text-lg text-[#676f9d] leading-relaxed">
          Describe your surroundings in detail, and our AI will pinpoint your location.
          Mention architecture, languages, signs, geography, or even the weather.
        </p>
      </div>

      <NatureLanguagePrompt
        value={input}
        onChange={setInput}
        onSubmit={handleSubmit}
      />
    </div>
  );
}