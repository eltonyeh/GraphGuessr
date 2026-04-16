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
    <div className="w-full max-w-3xl rounded-2xl border border-gray-200 bg-white p-7">
      <h1 className="mb-2 text-2xl font-semibold text-gray-900">
        Describe what you observe
      </h1>
      <p className="mb-6 text-base text-gray-600">
        Enter what you see, hear, and feel in the scene.
      </p>

      <label
        htmlFor="observation"
        className="mb-2 block text-sm font-semibold text-gray-900"
      >
        Observation input
      </label>
      <textarea
        id="observation"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Describe signs, language, weather, buildings, sounds, transport, atmosphere..."
        className="mb-6 min-h-72 w-full resize-none rounded-xl border border-gray-300 p-4 text-base leading-relaxed text-gray-900 focus:border-gray-500 focus:outline-none"
      />

      <div className="flex justify-end gap-3">
        <button
          type="button"
          className="rounded-lg border border-gray-300 bg-white px-5 py-3 text-base text-gray-900 hover:bg-gray-50"
        >
          Transcribe
        </button>
        <button
          type="button"
          onClick={onSubmit}
          className="rounded-lg border border-gray-900 bg-gray-900 px-5 py-3 text-base text-white hover:opacity-90"
        >
          Send
        </button>
      </div>
    </div>
  );
}
