import { IoCloseSharp, IoSparkles } from "react-icons/io5";

interface SummaryRoadmapModalProps {
  summaryContent: string;
  isLoadingSummary: boolean;
  setShowSummary: (show: boolean) => void;
}

function SummaryRoadmapModal(props: SummaryRoadmapModalProps) {
  const { summaryContent, isLoadingSummary, setShowSummary } = props;

  return (
    <div className="fixed inset-0 bg-black/50 z-[200] flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-ink-100">
          <span className="text-ink-900 font-semibold text-base">AI Summary</span>
          <button
            onClick={() => setShowSummary(false)}
            className="p-1.5 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-ink-100 transition-colors"
          >
            <IoCloseSharp className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {isLoadingSummary ? (
            <div className="flex flex-col items-center justify-center py-12 gap-6">
              {/* Magic sparkles animation */}
              <div className="relative w-16 h-16">
                <div className="absolute inset-0 flex items-center justify-center">
                  <IoSparkles className="w-8 h-8 text-purple-500 animate-pulse" />
                </div>
                <div className="absolute top-0 left-1/2 -translate-x-1/2">
                  <div
                    className="w-2 h-2 bg-purple-400 rounded-full animate-ping"
                    style={{ animationDelay: "0s" }}
                  />
                </div>
                <div className="absolute top-1/4 right-0">
                  <div
                    className="w-1.5 h-1.5 bg-primary-400 rounded-full animate-ping"
                    style={{ animationDelay: "0.2s" }}
                  />
                </div>
                <div className="absolute bottom-1/4 right-1">
                  <div
                    className="w-2 h-2 bg-purple-300 rounded-full animate-ping"
                    style={{ animationDelay: "0.4s" }}
                  />
                </div>
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2">
                  <div
                    className="w-1.5 h-1.5 bg-primary-300 rounded-full animate-ping"
                    style={{ animationDelay: "0.6s" }}
                  />
                </div>
                <div className="absolute bottom-1/4 left-1">
                  <div
                    className="w-2 h-2 bg-purple-400 rounded-full animate-ping"
                    style={{ animationDelay: "0.8s" }}
                  />
                </div>
                <div className="absolute top-1/4 left-0">
                  <div
                    className="w-1.5 h-1.5 bg-primary-400 rounded-full animate-ping"
                    style={{ animationDelay: "1s" }}
                  />
                </div>
              </div>
              <div className="text-center">
                <p className="text-purple-600 font-medium text-lg animate-pulse">
                  ✨ AI is generating summary...
                </p>
                <p className="text-ink-400 text-sm mt-1">
                  Please wait a moment
                </p>
              </div>
            </div>
          ) : (
            <div className="prose prose-sm max-w-none">
              {summaryContent.split("\n").map((line, index) => {
                if (line.startsWith("## ")) {
                  return (
                    <h2
                      key={index}
                      className="text-xl font-bold text-ink-800 mb-3"
                    >
                      {line.replace("## ", "")}
                    </h2>
                  );
                }
                if (line.startsWith("### ")) {
                  return (
                    <h3
                      key={index}
                      className="text-lg font-semibold text-ink-700 mt-4 mb-2"
                    >
                      {line.replace("### ", "")}
                    </h3>
                  );
                }
                if (line.startsWith("- ")) {
                  return (
                    <p key={index} className="text-ink-600 ml-4 my-1">
                      {line}
                    </p>
                  );
                }
                if (line.match(/^\d+\./)) {
                  const parts = line.split("**");
                  return (
                    <p key={index} className="text-ink-600 ml-4 my-1">
                      {parts.map((part, i) =>
                        i % 2 === 1 ? <strong key={i}>{part}</strong> : part,
                      )}
                    </p>
                  );
                }
                if (line.trim() === "") {
                  return <br key={index} />;
                }
                return (
                  <p key={index} className="text-ink-600 my-1">
                    {line}
                  </p>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-ink-200 bg-ink-50">
          <button
            onClick={() => setShowSummary(false)}
            className="w-full py-2.5 border border-ink-900 text-ink-900 font-medium rounded-lg hover:bg-ink-900 hover:text-white transition-all duration-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default SummaryRoadmapModal;
