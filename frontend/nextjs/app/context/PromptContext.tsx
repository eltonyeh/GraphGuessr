'use client';

import { createContext, useContext, useState } from 'react';

interface PromptContextValue {
  prompt: string;
  setPrompt: (p: string) => void;
}

const PromptContext = createContext<PromptContextValue>({ prompt: '', setPrompt: () => {} });

export function PromptProvider({ children }: { children: React.ReactNode }) {
  const [prompt, setPrompt] = useState('');
  return <PromptContext.Provider value={{ prompt, setPrompt }}>{children}</PromptContext.Provider>;
}

export const usePrompt = () => useContext(PromptContext);
