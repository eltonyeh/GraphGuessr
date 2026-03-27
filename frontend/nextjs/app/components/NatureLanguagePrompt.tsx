interface NatureLanguagePromptProps {
  input: string;
  response: { received_message: string; status: string } | null;
  loading: boolean;
  error: string;
  onInputChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export default function NatureLanguagePrompt({
  input,
  response,
  loading,
  error,
  onInputChange,
  onSubmit,
}: NatureLanguagePromptProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <main className="w-full max-w-md rounded-lg bg-white p-8 shadow-lg">
        <h1 className="mb-2 text-3xl font-bold text-gray-800">Graph Guessr</h1>
        <p className="mb-6 text-gray-600">Type in your prompt below:</p>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <input
              type="text"
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              placeholder="Enter your prompt..."
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              disabled={loading}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white transition-colors hover:bg-indigo-700 disabled:bg-gray-400"
          >
            {loading ? 'Sending...' : 'Send'}
          </button>
        </form>

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-red-700">
            {error}
          </div>
        )}

        {response && (
          <div className="mt-4 rounded-lg bg-green-50 p-4">
            <p className="text-sm font-semibold text-green-800">Success!</p>
            <p className="text-gray-700">
              <strong>Received:</strong> {response.received_message}
            </p>
            <p className="text-gray-700">
              <strong>Status:</strong> {response.status}
            </p>
          </div>
        )}
      </main>
    </div>
  );
}