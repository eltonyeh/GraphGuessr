'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import NatureLanguagePrompt from './components/NatureLanguagePrompt';
import GlobeVisualization from './components/GlobeVisualization';
import { parseImportFile, saveResult } from './lib/resultCache';

export default function Home() {
  const [input, setInput] = useState('');
  const [importError, setImportError] = useState('');
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleSubmit() {
    router.push(`/results?q=${encodeURIComponent(input)}`);
  }

  function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const result = parseImportFile(text);
      if (!result) {
        setImportError('Invalid file format.');
        return;
      }
      saveResult(result.query, result.candidates);
      router.push(`/results?q=${encodeURIComponent(result.query)}`);
    };
    reader.readAsText(file);
    e.target.value = '';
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

          <div className="mt-4 flex items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImport}
            />
            <button
              onClick={() => { setImportError(''); fileInputRef.current?.click(); }}
              className="text-sm font-semibold text-[#676f9d] transition-colors hover:text-[#a9b5df]"
            >
              ↑ Or import saved results
            </button>
            {importError && (
              <span className="text-sm text-red-400">{importError}</span>
            )}
          </div>

          <div className="mt-16">
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#676f9d]">
              ETH Zürich • XAIML • Group 14
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}