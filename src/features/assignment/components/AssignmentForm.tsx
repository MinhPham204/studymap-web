import { useEffect, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { AnimatePresence, motion } from "framer-motion";
import type { AssignmentFormData } from "../../../types/dto/assignment";

const EMPTY_FORM_VALUES: AssignmentFormData = {
  title: "",
  description: "",
  type: "file",
  startDate: "",
  endDate: "",
  visibility: "visible",
};

const formatDateTimeLocalValue = (value?: string) => {
  if (!value) return "";
  const parsedDate = new Date(value);
  if (Number.isNaN(parsedDate.getTime())) return value.slice(0, 16);
  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getDate()).padStart(2, "0");
  const hours = String(parsedDate.getHours()).padStart(2, "0");
  const minutes = String(parsedDate.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

const mapInitialFormValues = (initialData?: AssignmentFormData): AssignmentFormData => {
  if (!initialData) return EMPTY_FORM_VALUES;
  return {
    ...initialData,
    startDate: formatDateTimeLocalValue(initialData.startDate),
    endDate: formatDateTimeLocalValue(initialData.endDate),
  };
};

interface LabelFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}

function LabelField({ label, required, error, children }: LabelFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400 select-none">
        {label}
        {required && <span className="ml-1 text-rose-500">*</span>}
      </label>
      {children}
      <AnimatePresence>
        {error && (
          <motion.p
            key="err"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="text-xs text-rose-500 font-medium"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

const inputBase =
  "w-full rounded-2xl border border-black/[0.1] bg-[#F8F8F7] px-4 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 outline-none transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] focus:border-primary-400 focus:bg-white focus:ring-2 focus:ring-primary-400/15";

const inputError =
  "border-rose-300 focus:border-rose-400 focus:ring-rose-400/15";

interface AssignmentFormProps {
  initialData?: AssignmentFormData;
  onSubmit: (data: AssignmentFormData) => void;
  onCancel: () => void;
  isEditing?: boolean;
}

export default function AssignmentForm({
  initialData,
  onSubmit,
  onCancel,
  isEditing = false,
}: AssignmentFormProps) {
  const [descLength, setDescLength] = useState(initialData?.description?.length ?? 0);

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    formState: { errors, isValid },
  } = useForm<AssignmentFormData>({
    mode: "onChange",
    defaultValues: mapInitialFormValues(initialData),
  });

  useEffect(() => {
    reset(mapInitialFormValues(initialData));
    setDescLength(initialData?.description?.length ?? 0);
  }, [initialData, reset]);

  const typeValue = watch("type");
  const startDateValue = watch("startDate");
  const endDateValue = watch("endDate");
  const descValue = watch("description");

  useEffect(() => {
    setDescLength(descValue?.length ?? 0);
  }, [descValue]);

  void typeValue;

  const isDateRangeValid = () => {
    if (!startDateValue || !endDateValue) return true;
    return new Date(startDateValue) <= new Date(endDateValue);
  };

  const onFormSubmit = (data: AssignmentFormData) => {
    if (!isDateRangeValid()) return;
    onSubmit(data);
  };

  return (
    <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-5">
      {/* Title */}
      <LabelField label="Title" required error={errors.title?.message}>
        <input
          type="text"
          {...register("title", {
            required: "Title is required",
            minLength: { value: 3, message: "At least 3 characters" },
            maxLength: { value: 200, message: "Maximum 200 characters" },
          })}
          className={`${inputBase} ${errors.title ? inputError : ""}`}
          placeholder="e.g. Week 3 — Data Structures Report"
        />
      </LabelField>

      {/* Description */}
      <LabelField label="Description" error={errors.description?.message}>
        <div className="relative">
          <textarea
            {...register("description", {
              maxLength: { value: 2000, message: "Maximum 2000 characters" },
            })}
            className={`font-sans ${inputBase} resize-none leading-relaxed ${errors.description ? inputError : ""}`}
            rows={4}
            placeholder={"Describe the assignment requirements…\n- What should students submit?\n- Are there formatting rules?"}
          />
          <span
            className={`absolute bottom-2.5 right-3.5 text-[10px] font-mono tabular-nums select-none transition-colors ${
              descLength > 1800 ? "text-rose-500" : "text-ink-400"
            }`}
          >
            {descLength}/2000
          </span>
        </div>
      </LabelField>

      {/* Submission Type */}
      <Controller
        name="type"
        control={control}
        rules={{ required: "Type is required" }}
        render={({ field }) => (
          <LabelField label="Submission type" required error={errors.type?.message}>
            <div className="grid grid-cols-2 gap-2">
              {([
                {
                  value: "file",
                  icon: (
                    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                      <rect x="3" y="2" width="12" height="14" rx="2" stroke="currentColor" strokeWidth="1.4"/>
                      <path d="M6 7h6M6 10h6M6 13h3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
                    </svg>
                  ),
                  title: "File upload",
                  desc: "Documents, images, archives",
                },
                {
                  value: "text",
                  icon: (
                    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                      <path d="M3 5h12M3 8.5h12M3 12h8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
                    </svg>
                  ),
                  title: "Text editor",
                  desc: "Rich text submission",
                },
              ] as const).map((opt) => {
                const active = field.value === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => field.onChange(opt.value)}
                    className={`relative flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-left cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                      active
                        ? "border-primary-400 bg-primary-50 shadow-[0_0_0_4px_rgba(139,92,246,0.08)]"
                        : "border-black/[0.08] bg-[#F8F8F7] hover:border-primary-300 hover:bg-white"
                    }`}
                  >
                    <span className={`mt-0.5 flex-shrink-0 transition-colors ${active ? "text-primary-600" : "text-ink-400"}`}>
                      {opt.icon}
                    </span>
                    <span className="flex flex-col">
                      <span className={`text-sm font-semibold leading-tight ${active ? "text-primary-900" : "text-ink-900"}`}>
                        {opt.title}
                      </span>
                      <span className={`text-xs mt-0.5 ${active ? "text-primary-600" : "text-ink-400"}`}>
                        {opt.desc}
                      </span>
                    </span>
                    {active && (
                      <span className="absolute right-3 top-3 flex h-4 w-4 items-center justify-center rounded-full bg-primary-600">
                        <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                          <path d="M1.5 4L3.5 6L6.5 2" stroke="white" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </LabelField>
        )}
      />

      {/* Visibility Toggle */}
      <Controller
        name="visibility"
        control={control}
        render={({ field }) => (
          <div className="flex items-center justify-between rounded-2xl border border-black/[0.08] bg-[#F8F8F7] px-4 py-3.5">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400">Visibility</p>
              <p className="mt-0.5 text-sm font-semibold text-ink-900">
                {field.value === "visible" ? "Visible to students" : "Hidden from students"}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={field.value === "visible"}
              onClick={() => field.onChange(field.value === "visible" ? "hidden" : "visible")}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-400/40 ${
                field.value === "visible" ? "bg-primary-600" : "bg-ink-200"
              }`}
            >
              <motion.span
                layout
                transition={{ type: "spring", stiffness: 700, damping: 35 }}
                className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transform ${
                  field.value === "visible" ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        )}
      />

      {/* Date Range */}
      <div className="space-y-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-400">
          Duration<span className="ml-1 text-rose-500">*</span>
        </p>
        <div className="grid grid-cols-2 gap-3">
          <LabelField label="Starts" error={errors.startDate?.message}>
            <input
              type="datetime-local"
              {...register("startDate", { required: "Start date is required" })}
              className={`${inputBase} ${errors.startDate ? inputError : ""}`}
            />
          </LabelField>
          <LabelField
            label="Ends"
            error={
              errors.endDate?.message ||
              (startDateValue && endDateValue && !isDateRangeValid() ? "Must be after start" : undefined)
            }
          >
            <input
              type="datetime-local"
              {...register("endDate", {
                required: "End date is required",
                validate: () => isDateRangeValid() || "End date must be after start date",
              })}
              className={`${inputBase} ${
                errors.endDate || (startDateValue && endDateValue && !isDateRangeValid()) ? inputError : ""
              }`}
            />
          </LabelField>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2.5 pt-1">
        <button
          type="submit"
          disabled={!isValid || !isDateRangeValid()}
          className="group/btn inline-flex flex-1 items-center justify-between rounded-full bg-ink-900 px-5 py-2.5 text-sm font-semibold text-white transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-ink-800 disabled:cursor-not-allowed disabled:opacity-40 active:scale-[0.98]"
        >
          {isEditing ? "Save changes" : "Create assignment"}
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 transition-transform duration-300 group-hover/btn:scale-110">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M2 5h6M5.5 2.5L8 5l-2.5 2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </span>
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full border border-black/[0.1] bg-white px-5 py-2.5 text-sm font-medium text-ink-700 transition-all duration-300 hover:border-black/20 hover:bg-ink-50 active:scale-[0.98]"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
