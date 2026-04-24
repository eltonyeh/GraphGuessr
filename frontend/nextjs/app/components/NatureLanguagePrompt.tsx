'use client';

import { useState, useEffect, useRef } from 'react';

interface Props {
  value: string;
  onChange: (val: string) => void;
  onSubmit: () => void;
}

const PHRASES = [
  "I see a red suspension bridge in the fog...",
  "The street signs are written in Japanese...",
  "There's a gothic cathedral in a large square...",
  "It's a coastal city with steep, winding roads...",
];

export default function NatureLanguagePrompt({ value, onChange, onSubmit }: Props) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [placeholder, setPlaceholder] = useState('');
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (value.length > 0) return;

    const currentPhrase = PHRASES[phraseIndex];
    const typingSpeed = isDeleting ? 30 : 60;

    const timeout = setTimeout(() => {
      if (!isDeleting && placeholder === currentPhrase) {
        setTimeout(() => setIsDeleting(true), 2500);
      } else if (isDeleting && placeholder === '') {
        setIsDeleting(false);
        setPhraseIndex((prev) => (prev + 1) % PHRASES.length);
      } else {
        setPlaceholder(currentPhrase.substring(0, placeholder.length + (isDeleting ? -1 : 1)));
      }
    }, typingSpeed);

    return () => clearTimeout(timeout);
  }, [placeholder, isDeleting, phraseIndex, value]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 150)}px`;
    }
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      triggerSubmit();
    }
  };

  const triggerSubmit = () => {
    if (!value.trim()) return;
    setIsSubmitting(true);
    setTimeout(() => {
      onSubmit();
      setIsSubmitting(false);
    }, 300);
  };

  return (
    <div
      className={`relative w-full transition-all duration-300 ease-out cursor-text ${
        isSubmitting ? 'scale-[0.98] opacity-80' : 'scale-100 opacity-100'
      }`}
      onClick={() => textareaRef.current?.focus()}
    >
      <div className="relative flex items-end bg-[#424769] rounded p-1.5 pl-4 transition-colors duration-300 border border-[#2d3250] border-l-[6px] border-l-[#676f9d] hover:border-l-[#f9b17a] focus-within:border-l-[#f9b17a]">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          rows={1}
          className="w-full resize-none bg-transparent py-3 pr-4 text-[16px] leading-relaxed text-[#ffffff] placeholder-[#a9b5df] focus:outline-none scrollbar-hide font-medium"
          style={{ minHeight: '52px', maxHeight: '150px' }}
        />

        <button
          onClick={(e) => { e.stopPropagation(); triggerSubmit(); }}
          disabled={!value.trim()}
          className={`mb-1 shrink-0 flex h-10 w-10 items-center justify-center rounded transition-all duration-300 ${
            value.trim() 
              ? 'bg-[#f9b17a] text-[#2d3250] shadow-[0_4px_14px_rgba(249,177,122,0.3)] hover:brightness-110 active:scale-95' 
              : 'bg-[#2d3250] text-[#676f9d] cursor-not-allowed'
          }`}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="19" x2="12" y2="5"></line>
            <polyline points="5 12 12 5 19 12"></polyline>
          </svg>
        </button>
      </div>
    </div>
  );
}