'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import NatureLanguagePrompt from './components/NatureLanguagePrompt';
import GlobeVisualization from './components/GlobeVisualization';
import { usePrompt } from './context/PromptContext';

export default function Home() {
  const [input, setInput] = useState('');
  const router = useRouter();
  const { setPrompt } = usePrompt();

  function handleSubmit() {
    setPrompt(input);
    router.push('/results');
  }

  return (
    <div className="relative flex min-h-screen w-full bg-[#2d3250] font-sans overflow-hidden">

      <div className="absolute top-0 right-[-10%] w-[65%] h-full flex items-center justify-center pointer-events-auto bg-[radial-gradient(circle_at_center,_#424769_0%,_transparent_70%)] opacity-80" />

      <div className="absolute top-0 right-[-5%] w-[60%] h-full flex items-center justify-center pointer-events-auto">
        <GlobeVisualization />
      </div>

      <div className="relative z-10 flex w-full h-full min-h-screen flex-col justify-center pl-16 pr-8 lg:pl-24 lg:pr-12 pointer-events-none">
        <div className="max-w-xl pointer-events-auto">
          <h1 className="mb-8 text-7xl font-black tracking-tighter text-[#ffffff] leading-[0.9]">
            Graph<br />Guessr<span className="text-[#f9b17a]">.</span>
          </h1>

          <p className="mb-12 text-xl font-medium leading-relaxed text-[#a9b5df] max-w-md">
            The world is a network of concepts. Describe your surroundings, and our AI will solve for your exact location.
          </p>

          <div className="w-full drop-shadow-[0_16px_40px_rgba(0,0,0,0.3)]">
            <NatureLanguagePrompt
              value={input}
              onChange={setInput}
              onSubmit={handleSubmit}
            />
          </div>

          <div className="mt-20">
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#676f9d]">
              ETH Zürich • XAIML • Group 14
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}