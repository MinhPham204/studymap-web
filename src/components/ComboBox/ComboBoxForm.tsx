import { useState, useRef, useEffect } from "react";
import { Controller, type Control, type Path } from "react-hook-form";
import { IoMdArrowDropdown, IoMdSearch } from "react-icons/io";

interface ComboBoxOption {
  id: string;
  name: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
interface ComboBoxFormProps<T extends Record<string, any>> {
  id: Path<T>;
  label: string;
  control: Control<T>;
  options: ComboBoxOption[];
  placeholder?: string;
  loadMoreOptions?: () => void;
  hasMore?: boolean;
  isLoading?: boolean;
  theme?: "light" | "dark";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function ComboBoxForm<T extends Record<string, any>>({
  id,
  label,
  control,
  options,
  placeholder = "Select an option",
  loadMoreOptions,
  hasMore = false,
  isLoading = false,
  theme = "light",
}: ComboBoxFormProps<T>) {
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

  const themeClasses = {
    light: {
      container: "w-full mb-5",
      trigger:
        "border border-ink-300 rounded-md p-2 w-full cursor-pointer flex items-center justify-between bg-white hover:border-ink-400 transition-colors",
      dropdown:
        "absolute z-50 left-0 right-0 top-full mt-1 bg-white border border-ink-300 rounded-md shadow-lg max-h-64 overflow-hidden",
      searchInput:
        "w-full border border-ink-300 rounded-md p-2 pl-8 focus:outline-none focus:border-primary-500",
      option: "p-2 cursor-pointer hover:bg-ink-100",
      optionSelected: "bg-primary-50 font-medium",
      labelActive:
        "-top-2 left-2 text-xs bg-white px-1 text-primary-500 font-medium",
      labelInactive: "top-2 left-3 text-ink-400 text-base",
      loadingText: "text-ink-500",
    },
    dark: {
      container: "w-full mb-5",
      trigger:
        "border border-ink-600 rounded-md p-2 w-full cursor-pointer flex items-center justify-between bg-ink-800 hover:border-ink-500 transition-colors",
      dropdown:
        "absolute z-50 left-0 right-0 top-full mt-1 bg-ink-800 border border-ink-600 rounded-md shadow-lg max-h-64 overflow-hidden",
      searchInput:
        "w-full border border-ink-600 rounded-md p-2 pl-8 focus:outline-none focus:border-primary-400 bg-ink-700 text-white",
      option: "p-2 cursor-pointer hover:bg-ink-700 text-white",
      optionSelected: "bg-primary-900 font-medium text-primary-200",
      labelActive:
        "-top-2 left-2 text-xs bg-ink-800 px-1 text-primary-400 font-medium",
      labelInactive: "top-2 left-3 text-ink-400 text-base",
      loadingText: "text-ink-400",
    },
  };

  const tc = themeClasses[theme];

  return (
    <Controller
      name={id}
      control={control}
      render={({ field, fieldState }) => {
        const selectedOption = options.find(
          (option) => option.id === field.value,
        );

        return (
          <div className={tc.container}>
            <div className="relative" ref={dropdownRef}>
              <div className={tc.trigger} onClick={() => setIsOpen(!isOpen)}>
                <span
                  className={
                    selectedOption
                      ? "text-black dark:text-white"
                      : "text-ink-400"
                  }
                >
                  {selectedOption ? selectedOption.name : placeholder}
                </span>
                <IoMdArrowDropdown className="text-ink-400" />
              </div>

              <label
                htmlFor={id}
                className={`absolute transition-all pointer-events-none ${
                  tc.labelActive
                }`}
              >
                {label}
              </label>

              {isOpen && (
                <div className={tc.dropdown}>
                  <div className="p-2 border-b border-ink-200 dark:border-ink-600 sticky top-0 bg-white dark:bg-ink-800">
                    <div className="relative">
                      <input
                        type="text"
                        className={tc.searchInput}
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
                        className={`${tc.option} ${field.value === option.id ? tc.optionSelected : ""}`}
                        onClick={() => {
                          field.onChange(option.id);
                          setIsOpen(false);
                          setSearchTerm("");
                        }}
                      >
                        {option.name}
                      </div>
                    ))}

                    {hasMore && (
                      <div
                        ref={loadingRef}
                        className={`p-2 text-center ${tc.loadingText}`}
                      >
                        {isLoading ? (
                          <div className="inline-block animate-spin rounded-full h-4 w-4 border-4 border-ink-200 border-t-ink-600"></div>
                        ) : (
                          <span className="text-sm">Scroll for more...</span>
                        )}
                      </div>
                    )}

                    {!hasMore && filteredOptions.length === 0 && (
                      <div className={`p-2 text-center ${tc.loadingText}`}>
                        No results found
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {fieldState.error && (
              <p className="text-red-500 text-sm mt-1">
                {fieldState.error.message}
              </p>
            )}
          </div>
        );
      }}
    />
  );
}
