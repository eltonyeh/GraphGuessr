'use client';

interface NatureLanguagePromptProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
}

export default function NatureLanguagePrompt({
  value,
  onChange,
  onSubmit,
}: NatureLanguagePromptProps) {
  return (
    <div className="w-full max-w-3xl rounded-[24px] border border-[#676f9d]/15 bg-[#ffffff] p-10 shadow-[0_8px_30px_rgb(66,71,105,0.06)]">
      <h2 className="mb-2 text-2xl font-bold text-[#2d3250]">
        Describe what you observe
      </h2>
      <p className="mb-8 text-base text-[#676f9d]">
        Enter what you see, hear, and feel in the scene.
      </p>

      <label
        htmlFor="observation"
        className="mb-3 block text-sm font-semibold text-[#424769]"
      >
        Observation input
      </label>
      <textarea
        id="observation"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="e.g., I am near an airport, people are speaking Swiss German, and the signs point to Kloten..."
        className="mb-8 min-h-[280px] w-full resize-none rounded-2xl border border-[#676f9d]/20 bg-[#ffffff] p-5 text-base leading-relaxed text-[#2d3250] placeholder-[#676f9d]/40 transition-all duration-200 focus:border-[#f9b17a] focus:outline-none focus:ring-4 focus:ring-[#f9b17a]/10"
      />

      <div className="flex justify-end gap-4">
        <button
          type="button"
          className="rounded-full bg-transparent px-6 py-3 text-sm font-semibold text-[#676f9d] transition-colors hover:bg-[#676f9d]/5"
        >
          Transcribe
        </button>
        <button
          type="button"
          onClick={onSubmit}
          className="rounded-full bg-[#f9b17a] px-10 py-3 text-sm font-bold text-[#2d3250] shadow-[0_4px_14px_rgba(249,177,122,0.4)] transition-transform hover:-translate-y-0.5 active:translate-y-0"
        >
          Send
        </button>
      </div>
    </div>
  );
}