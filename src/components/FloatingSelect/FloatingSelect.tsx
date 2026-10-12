import { type ReactNode } from "react";
import { Controller, type Control, type Path } from "react-hook-form";

type Theme = "dark" | "light";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
interface FloatingSelectProps<T extends Record<string, any>> {
  id: Path<T>;
  label: string;
  icon?: ReactNode;
  control: Control<T>;
  theme?: Theme;
  options: { value: string; label: string }[];
  placeholder?: string;
  disabled?: boolean;
  loading?: boolean;
  required?: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function FloatingSelect<T extends Record<string, any>>({
  id,
  label,
  icon,
  control,
  theme = "light",
  options,
  placeholder,
  disabled = false,
  loading = false,
  required = false,
}: FloatingSelectProps<T>) {
  return (
    <Controller
      name={id}
      control={control}
      render={({ field, fieldState }) => {
        const hasValue =
          field.value !== null &&
          field.value !== undefined &&
          String(field.value).trim() !== "";
        const isActive = hasValue || fieldState.isTouched;
        const placeholderText =
          placeholder || (label ? `Select ${label}` : "Select an option");
        const useTopLabel = Boolean(placeholder && label);

        return (
          <div className="w-full mb-5">
            {useTopLabel && (
              <label
                htmlFor={id}
                className="mb-2 block text-sm font-semibold text-ink-700"
              >
                {label} {required && <span className="text-red-500">*</span>}
              </label>
            )}

            <div className="relative">
              <select
                id={id}
                {...field}
                value={field.value ?? ""}
                disabled={disabled || loading}
                className={`
                  ${theme === "dark" ? "float-select-dark" : "float-select-light"}
                  ${disabled || loading ? "cursor-not-allowed opacity-70" : ""}
                `}
              >
                <option value="">{loading ? "Loading options..." : placeholderText}</option>
                {options.map((option) => (
                  <option
                    key={option.value}
                    value={option.value}
                    className={`${theme === "dark" ? "" : ""}`}
                  >
                    {option.label}
                  </option>
                ))}
              </select>

              {label && !useTopLabel && (
                <label
                  htmlFor={id}
                  className={`
                    ${
                      theme === "dark"
                        ? "float-select-label-dark"
                        : "float-select-label-light"
                    }
                    ${
                      isActive
                        ? theme === "dark"
                          ? "float-select-label-dark-active"
                          : "float-select-label-light-active"
                        : theme === "dark"
                          ? "float-select-label-dark-unactive"
                          : "float-select-label-light-unactive"
                    }
                  `}
                >
                  {label}
                </label>
              )}

              {icon && (
                <span
                  className={`${
                    theme === "dark"
                      ? "float-select-icon-dark"
                      : "float-select-icon-light"
                  }`}
                >
                  {icon}
                </span>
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
