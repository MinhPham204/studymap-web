import { useState, type ReactNode } from "react";
import { Controller, type Control, type Path } from "react-hook-form";
import { IoEyeOffOutline, IoEyeOutline } from "react-icons/io5";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
interface StandardInputProps<T extends Record<string, any>> {
  id: Path<T>;
  label: string;
  value?: string;
  type?: string;
  icon?: ReactNode;
  required?: boolean;
  disable?: boolean;
  control?: Control<T>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function StandardInput<T extends Record<string, any>>({
  id,
  type = "text",
  label,
  icon,
  required = false,
  disable = false,
  control,
}: StandardInputProps<T>) {
  const [typeInput, setTypeInput] = useState(type);
  const [hidePassword, setHidePassword] = useState(true);
  const [isFocused, setIsFocused] = useState(false);
  
  return (
    <Controller
      name={id}
      control={control}
      render={({ field, fieldState }) => {
        const hasError = !!fieldState.error;
        
        return (
          <div className="w-full mb-5">
            {/* Label */}
            <label
              htmlFor={id}
              className="block text-sm font-semibold text-ink-700 mb-2"
            >
              {label} {required && <span className="text-red-500">*</span>}
            </label>

            <div className="relative group">
              {/* Glow effect */}
              <div className={`
                absolute -inset-0.5 rounded-xl opacity-0 blur-sm transition-all duration-300
                ${isFocused && !disable ? "opacity-40" : "group-hover:opacity-20"}
                ${hasError ? "bg-red-500" : "bg-primary-500"}
              `}></div>
              
              {/* Input container */}
              <div className={`
                relative bg-white rounded-xl border-2 transition-all duration-300
                ${disable 
                  ? "bg-ink-100 border-ink-200 cursor-not-allowed" 
                  : hasError 
                    ? "border-red-300 focus-within:border-red-500" 
                    : isFocused 
                      ? "border-primary-500 shadow-sm" 
                      : "border-ink-200 hover:border-ink-300"
                }
              `}>
                {/* Input */}
                <input
                  disabled={disable}
                  type={typeInput}
                  id={id}
                  placeholder=" "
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
                    py-3
                    px-4
                    pr-10
                    outline-none
                    text-sm
                    rounded-xl
                    placeholder-ink-400
                    ${disable ? "cursor-not-allowed text-ink-500" : ""}
                  `}
                />

                {/* Icon (nếu có) */}
                {icon && !type.includes("password") && (
                  <span className={`absolute right-4 top-1/2 -translate-y-1/2 transition-colors ${isFocused ? "text-primary-500" : "text-ink-400"}`}>
                    {icon}
                  </span>
                )}
                
                {/* type password */}
                {type === "password" && (
                  <button
                    type="button"
                    className={`absolute right-4 top-1/2 -translate-y-1/2 transition-colors cursor-pointer ${isFocused ? "text-primary-500" : "text-ink-400 hover:text-ink-600"}`}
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

            {/* Error */}
            {fieldState.error && (
              <div className="flex items-center gap-1.5 mt-2">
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
