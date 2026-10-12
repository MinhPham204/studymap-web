import { Spinner } from "../Spinner/Spinner";

type LoadingCardProps = {
  isLoading: boolean;
  onClose: () => void;
  onViewDetails: () => void;
};

function LoadingCard({ isLoading, onClose, onViewDetails }: LoadingCardProps) {
  return (
    <div
      className={`fixed bottom-6 right-6 w-80 bg-white rounded-lg shadow-lg p-4 z-[9999] border-l-4 transition-all duration-300 ${
        isLoading ? "border-primary-500" : "border-emerald-500"
      }`}
    >
      {/* Header */}
      <div className="flex justify-between items-center mb-3">
        <h4 className="text-base font-semibold text-ink-800 m-0">
          {isLoading ? "Processing..." : "Completed!"}
        </h4>
        <button
          className="text-ink-400 hover:text-ink-800 text-2xl leading-none focus:outline-none transition-colors"
          onClick={onClose}
          title="Close"
        >
          &times;
        </button>
      </div>

      {/* Body: Loading state or view details button */}
      <div className="flex flex-col gap-3 text-ink-600 text-sm">
        {isLoading ? (
          <div className="flex items-center gap-3 rounded-2xl border border-ink-100 bg-ink-50 px-3 py-3">
            <Spinner size="sm" />
            <span>Loading data into the system....</span>
          </div>
        ) : (
          <>
            <span>The data has been successfully downloaded.</span>
            <button
              className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold py-2 px-4 rounded transition-colors duration-200"
              onClick={onViewDetails}
            >
              View detail
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default LoadingCard;
