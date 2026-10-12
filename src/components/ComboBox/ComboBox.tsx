import { useState, useRef, useEffect } from "react";
import { IoMdArrowDropdown, IoMdSearch } from "react-icons/io";

interface ComboBoxOption {
  id: string;
  name: string;
}

interface ComboBoxProps {
  options: ComboBoxOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  loadMoreOptions?: () => void;
  hasMore?: boolean;
  isLoading?: boolean;
  theme?: "light" | "dark";
}

export default function ComboBox({
  options,
  value,
  onChange,
  placeholder = "Select an option",
  loadMoreOptions,
  hasMore = false,
  isLoading = false,
  theme = "light",
}: ComboBoxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen || !hasMore || !loadMoreOptions) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isLoading) {
          loadMoreOptions();
        }
      },
      { threshold: 0.1 },
    );

    if (loadingRef.current) {
      observer.observe(loadingRef.current);
    }

    return () => observer.disconnect();
  }, [isOpen, hasMore, loadMoreOptions, isLoading]);

  const filteredOptions = options.filter((option) =>
    option.name.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const selectedOption = options.find((option) => option.id === value);

  const handleSelect = (optionId: string) => {
    onChange(optionId);
    setIsOpen(false);
    setSearchTerm("");
  };

  return (
    <div ref={dropdownRef} className="relative w-full">
      <div
        className={`border border-ink-300 rounded-md p-2 w-full cursor-pointer flex items-center justify-between bg-white hover:border-ink-400 transition-colors ${
          theme === "dark" ? "bg-ink-800 border-ink-600 text-white" : ""
        }`}
        onClick={() => setIsOpen(!isOpen)}
      >
        <span
          className={
            selectedOption ? "text-black dark:text-white" : "text-ink-400"
          }
        >
          {selectedOption ? selectedOption.name : placeholder}
        </span>
        <IoMdArrowDropdown className="text-ink-400" />
      </div>

      {isOpen && (
        <div
          className={`absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-ink-300 rounded-md shadow-lg max-h-64 overflow-hidden ${
            theme === "dark" ? "bg-ink-800 border-ink-600" : ""
          }`}
        >
          <div
            className={`p-2 border-b border-ink-200 ${theme === "dark" ? "border-ink-600 bg-ink-800" : ""}`}
          >
            <div className="relative">
              <input
                type="text"
                className={`w-full border border-ink-300 rounded-md p-2 pl-8 focus:outline-none focus:border-primary-500 ${
                  theme === "dark"
                    ? "bg-ink-700 border-ink-600 text-white"
                    : ""
                }`}
                placeholder="Search..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onClick={(e) => e.stopPropagation()}
              />
              <IoMdSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400" />
            </div>
          </div>

          <div className="overflow-y-auto max-h-48">
            {filteredOptions.map((option) => (
              <div
                key={option.id}
                className={`p-2 cursor-pointer hover:bg-ink-100 ${
                  value === option.id ? "bg-primary-50 font-medium" : ""
                } ${theme === "dark" ? "hover:bg-ink-700 text-white" : ""}`}
                onClick={() => handleSelect(option.id)}
              >
                {option.name}
              </div>
            ))}

            {hasMore && (
              <div ref={loadingRef} className="p-2 text-center text-ink-500">
                {isLoading ? (
                  <div className="inline-block animate-spin rounded-full h-4 w-4 border-4 border-ink-200 border-t-ink-600"></div>
                ) : (
                  <span className="text-sm">Scroll for more...</span>
                )}
              </div>
            )}

            {!hasMore && filteredOptions.length === 0 && (
              <div className="p-2 text-center text-ink-500">
                No results found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
