interface ResultBlockProps {
  response: {
    received_message: string;
    sparql: string;
    graph: string;
    answer: string;
    status: string;
  };
  ref: React.Ref<HTMLDivElement>;
}

export default function ResultBlock({ response, ref }: ResultBlockProps) {
  return (
    <div className="w-full max-w-4xl mt-6 rounded-lg bg-white p-6 shadow-lg" ref={ref}>
      <h2 className="text-2xl font-bold text-gray-800 mb-4">
        Result
      </h2>

      <div className="space-y-4">

        <div>
          <p className="font-semibold text-gray-700">Answer</p>
          <p className="text-gray-800">{response.answer}</p>
        </div>

        <div>
          <p className="font-semibold text-gray-700">SPARQL</p>
          <pre className="bg-gray-100 p-3 rounded text-sm overflow-x-auto">
            {response.sparql}
          </pre>
        </div>

        <div>
          <p className="font-semibold text-gray-700">Graph</p>
          <pre className="bg-gray-100 p-3 rounded text-sm overflow-x-auto">
            {response.graph}
          </pre>
        </div>

        <div className="text-sm text-gray-500">
          Status: {response.status}
        </div>

      </div>
    </div>
  );
}