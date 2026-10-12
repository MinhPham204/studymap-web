import { Editor } from "@tiptap/react";
import { useState, useEffect, useRef } from "react";
import { FaYoutube, FaTimes, FaCheck, FaPlay } from "react-icons/fa";
import { IoClose } from "react-icons/io5";

interface AddYoutubeProps {
  editor: Editor;
  onClose: () => void;
}

function AddYoutube({ editor, onClose }: AddYoutubeProps) {
  const [url, setUrl] = useState("");
  const [width, setWidth] = useState(540);
  const [height, setHeight] = useState(315);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Extract video ID from YouTube URL
  const extractVideoId = (url: string): string | null => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : null;
  };

  const handleUrlChange = (value: string) => {
    setUrl(value);
    setError("");
    const id = extractVideoId(value);
    setVideoId(id);
  };

  const handleSubmit = () => {
    if (!url.trim()) {
      setError("Please enter a YouTube URL");
      return;
    }

    if (!videoId) {
      setError("Invalid YouTube URL. Please check and try again.");
      return;
    }

    // Use chain to call setYoutubeVideo
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (editor.chain().focus() as any).setYoutubeVideo({
      src: url,
      width: width,
      height: height,
    }).run();
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSubmit();
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  const presetSizes = [
    { label: "Small", width: 320, height: 180 },
    { label: "Medium", width: 540, height: 315 },
    { label: "Large", width: 720, height: 405 },
    { label: "Full", width: 100, height: 56, isPercent: true },
  ];

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-white rounded-xl shadow-lg w-[520px] max-w-[95vw] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-ink-100 flex items-center justify-between">
          <h3 className="text-ink-900 font-semibold text-base">Add YouTube Video</h3>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-ink-400 hover:text-ink-700 hover:bg-ink-100 transition-colors"
          >
            <IoClose className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* URL Input */}
          <div>
            <label className="block text-sm font-medium text-ink-700 mb-2">
              YouTube URL
            </label>
            <div className="relative">
              <input
                ref={inputRef}
                type="text"
                value={url}
                onChange={(e) => handleUrlChange(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="https://www.youtube.com/watch?v=..."
                className={`w-full px-4 py-3 pr-10 rounded-xl border-2 ${
                  error
                    ? "border-red-300 focus:border-red-500 focus:ring-red-200"
                    : videoId
                    ? "border-green-300 focus:border-green-500 focus:ring-green-200"
                    : "border-ink-200 focus:border-red-500 focus:ring-red-200"
                } outline-none transition-all focus:ring-4`}
              />
              {url && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {videoId ? (
                    <FaCheck className="w-4 h-4 text-green-500" />
                  ) : (
                    <FaTimes className="w-4 h-4 text-red-400" />
                  )}
                </div>
              )}
            </div>
            {error && (
              <p className="mt-2 text-sm text-red-500 flex items-center gap-1">
                <FaTimes className="w-3 h-3" />
                {error}
              </p>
            )}
          </div>

          {/* Video Preview */}
          {videoId && (
            <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
              <label className="block text-sm font-medium text-ink-700 mb-2">
                Preview
              </label>
              <div className="relative rounded-xl overflow-hidden bg-ink-900 aspect-video group">
                <img
                  src={`https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`}
                  alt="Video thumbnail"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    // Fallback to lower quality thumbnail
                    (e.target as HTMLImageElement).src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
                  }}
                />
                <div className="absolute inset-0 bg-black/30 flex items-center justify-center group-hover:bg-black/40 transition-colors">
                  <div className="w-16 h-16 rounded-full bg-red-600 flex items-center justify-center shadow-lg transform group-hover:scale-110 transition-transform">
                    <FaPlay className="w-6 h-6 text-white ml-1" />
                  </div>
                </div>
                <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/70 rounded text-white text-xs">
                  YouTube
                </div>
              </div>
            </div>
          )}

          {/* Size Options */}
          <div>
            <label className="block text-sm font-medium text-ink-700 mb-2">
              Video Size
            </label>
            <div className="grid grid-cols-4 gap-2">
              {presetSizes.map((size) => (
                <button
                  key={size.label}
                  onClick={() => {
                    setWidth(size.width);
                    setHeight(size.height);
                  }}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                    width === size.width && height === size.height
                      ? "bg-red-500 text-white shadow-md"
                      : "bg-ink-100 text-ink-600 hover:bg-ink-200"
                  }`}
                >
                  {size.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3 mt-3">
              <div className="flex-1">
                <label className="block text-xs text-ink-500 mb-1">Width (px)</label>
                <input
                  type="number"
                  value={width}
                  onChange={(e) => setWidth(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-ink-200 text-sm focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none transition-all"
                />
              </div>
              <div className="text-ink-400 mt-5">×</div>
              <div className="flex-1">
                <label className="block text-xs text-ink-500 mb-1">Height (px)</label>
                <input
                  type="number"
                  value={height}
                  onChange={(e) => setHeight(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-ink-200 text-sm focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none transition-all"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-ink-50 border-t border-ink-100 flex items-center justify-between">
          <p className="text-xs text-ink-500">
            Supports: youtube.com, youtu.be
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-ink-600 hover:bg-ink-200 transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!videoId}
              className={`px-5 py-2 rounded-lg font-medium transition-all flex items-center gap-2 ${
                videoId
                  ? "bg-red-600 text-white hover:bg-red-700 shadow-md hover:shadow-lg"
                  : "bg-ink-200 text-ink-400 cursor-not-allowed"
              }`}
            >
              <FaYoutube className="w-4 h-4" />
              Embed Video
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AddYoutube;
