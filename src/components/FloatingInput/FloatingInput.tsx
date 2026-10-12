import { useState, type ReactNode } from "react";
import { Controller, type Control, type Path } from "react-hook-form";
import { IoEyeOffOutline, IoEyeOutline } from "react-icons/io5";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
interface FloatingInputProps<T extends Record<string, any>> {
  id: Path<T>;
  label: string;
  value?: string;
  type?: string;
  icon?: ReactNode;
  control?: Control<T>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function FloatingInput<T extends Record<string, any>>({
  id,
  type = "text",
  label,
  icon,
  control,
}: FloatingInputProps<T>) {
  const [typeInput, setTypeInput] = useState(type);
  const [hidePassword, setHidePassword] = useState(true);
  const [isFocused, setIsFocused] = useState(false);

  return (
    <Controller
      name={id}
      control={control}
      render={({ field, fieldState }) => {
        const isActive =
          field.value !== "" || fieldState.isTouched || isFocused;
        const hasError = !!fieldState.error;

        return (
          <div className="w-full mb-4">
            {/* Container input + floating label */}
            <div className="relative group">
              {/* Input container */}
              <div
                className={`
                relative rounded-xl 
                border transition-all duration-300 bg-white
                ${
                  hasError
                    ? "border-red-500 ring-2 ring-red-500/10" // Error state
                    : isFocused
                      ? "border-primary-500 ring-4 ring-primary-500/10 shadow-lg shadow-primary-500/10" // Focus state
                      : "border-ink-300 hover:border-ink-400 shadow-sm" // Default state
                }
              `}
              >
                {/* Icon left */}
                {icon && (
                  <span
                    className={`
                    absolute left-4 top-1/2 -translate-y-1/2 transition-colors duration-300 z-10
                    ${
                      hasError
                        ? "text-red-500"
                        : isFocused
                          ? "text-primary-500"
                          : "text-ink-400 group-hover:text-ink-500"
                    }
                  `}
                  >
                    {icon}
                  </span>
                )}

                <input
                  type={typeInput}
                  id={id}
                  {...field}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => {
                    setIsFocused(false);
                    field.onBlur();
                  }}
                  className={`
                    w-full
                    bg-transparent
                    text-ink-900 
                    outline-none
                    py-3.5
                    font-medium
                    transition-all
                    duration-300
                    placeholder-transparent
                    ${icon ? "pl-11 pr-11" : "pl-4 pr-11"}
                  `}
                  placeholder={label}
                />

                {/* Floating Label */}
                <label
                  htmlFor={id}
                  className={`
                    absolute pointer-events-none px-1
                    transition-all duration-300 ease-out bg-white
                    ${icon ? "left-11" : "left-4"}
                    ${
                      isActive
                        ? `-top-2.5 text-xs font-semibold rounded-sm leading-none
                           ${hasError ? "text-red-500" : "text-primary-600"}`
                        : "top-3.5 text-sm text-ink-400"
                    }
                  `}
                >
                  {label}
                </label>

                {/* Eye icon for password */}
                {type === "password" && (
                  <button
                    type="button"
                    className={`
                      absolute right-4 top-1/2 -translate-y-1/2 
                      transition-colors duration-300 cursor-pointer z-10
                      ${
                        isFocused
                          ? "text-primary-500"
                          : "text-ink-400 hover:text-ink-600"
                      }
                    `}
                    onClick={() => {
                      setTypeInput(hidePassword ? "text" : "password");
                      setHidePassword(!hidePassword);
                    }}
                  >
                    {hidePassword ? (
                      <IoEyeOutline className="w-5 h-5" />
                    ) : (
                      <IoEyeOffOutline className="w-5 h-5" />
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Error message */}
            {fieldState.error && (
              <div className="flex items-center gap-1.5 mt-1.5 ml-1">
                <div className="w-1 h-1 rounded-full bg-red-500"></div>
                <p className="text-red-500 text-xs font-medium">
                  {fieldState.error.message}
                </p>
              </div>
            )}
          </div>
        );
      }}
    />
  );
}
