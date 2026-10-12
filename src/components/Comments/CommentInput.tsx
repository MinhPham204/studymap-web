import { useState } from "react";
import { FaPaperPlane } from "react-icons/fa";

interface CommentInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  placeholder?: string;
  onCancel?: () => void;
  submitLabel?: string;
}

export default function CommentInput({
  value,
  onChange,
  onSubmit,
  placeholder = "Write a comment...",
  onCancel,
  submitLabel = "Post",
}: CommentInputProps) {
  const [isFocused, setIsFocused] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value.trim()) {
      onSubmit();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && e.metaKey) {
      handleSubmit(e);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => !value && setIsFocused(false)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="w-full min-h-[80px] p-3 border border-ink-200 rounded-lg text-sm resize-none focus:outline-none focus:border-ink-900 transition-all"
        rows={3}
      />
      <div className="flex justify-end gap-2">
        {onCancel && isFocused && (
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 text-sm text-ink-600 hover:text-ink-800 transition-colors"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={!value.trim()}
          className="flex items-center gap-2 px-4 py-1.5 border border-ink-900 text-ink-900 text-sm font-medium rounded-lg hover:bg-ink-900 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <FaPaperPlane className="w-3 h-3" />
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
