import { useEffect } from "react";
import { useForm } from "react-hook-form";
import ComboBoxForm from "../../../components/ComboBox/ComboBoxForm";
import type { Quiz, QuizFormData } from "../../../types/dto/quiz";
import StandardInput from "../../../components/StandardInput/StandardInput";
import * as yup from "yup";
import { yupResolver } from "@hookform/resolvers/yup";
import { useRoadmaps } from "../context/RoadmapContext";

const formatDateTimeLocalValue = (value?: string) => {
  if (!value) return "";

  const parsedDate = new Date(value);
  if (Number.isNaN(parsedDate.getTime())) {
    return value.slice(0, 16);
  }

  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getDate()).padStart(2, "0");
  const hours = String(parsedDate.getHours()).padStart(2, "0");
  const minutes = String(parsedDate.getMinutes()).padStart(2, "0");

  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

interface QuizFormProps {
  quiz?: Quiz | null;
  onSubmit: (data: QuizFormData) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

interface QuizFormValues {
  title: string;
  description: string;
  roadmapId: string;
  startDate: string;
  endDate: string;
  visible: boolean;
}

export default function QuizForm({
  quiz,
  onSubmit,
  onCancel,
  isLoading = false,
}: QuizFormProps) {
  const { roadmaps, loadRoadmaps, hasMoreRoadmaps, isRoadmapsLoading } =
    useRoadmaps();

  const validationSchema = yup.object().shape({
    title: yup.string().required("Title is required"),
    description: yup.string().defined(),
    roadmapId: yup.string().required("Roadmap is required"),
    startDate: yup.string().defined(),
    endDate: yup
      .string()
      .defined()
      .test(
        "is-after-start",
        "End time must be after start time",
        function validateEndDate(endDate) {
          const { startDate } = this.parent as QuizFormData;
          if (!startDate || !endDate) return true;
          return new Date(endDate) > new Date(startDate);
        },
      ),
    visible: yup.boolean().defined(),
  });

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    reset,
  } = useForm<QuizFormValues>({
    defaultValues: {
      title: "",
      description: "",
      roadmapId: "",
      startDate: "",
      endDate: "",
      visible: false,
    },
    resolver: yupResolver(validationSchema),
  });

  useEffect(() => {
    if (quiz) {
      reset({
        title: quiz.title,
        description: quiz.description,
        roadmapId: quiz.roadmapId,
        startDate: formatDateTimeLocalValue(quiz.startDate),
        endDate: formatDateTimeLocalValue(quiz.endDate),
        visible: quiz.visible,
      });
    }
  }, [quiz, reset]);

  const handleFormSubmit = async (data: QuizFormValues) => {
    await onSubmit({
      ...data,
      startDate: data.startDate || undefined,
      endDate: data.endDate || undefined,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 ">
      <div className="bg-white rounded-xl w-full max-w-2xl max-h-[100vh] overflow-hidden">
        <div className="p-4 border-b">
          <h2 className="text-2xl font-bold">
            {quiz ? "Edit Quiz" : "Create New Quiz"}
          </h2>
          <p className="text-ink-500 text-sm mt-1">
            Fill in the quiz details below
          </p>
        </div>
        <div className="relative max-h-[80vh] overflow-y-auto">
          <form onSubmit={handleSubmit(handleFormSubmit)} className="p-6 space-y-4">
            {/* Title */}
            <StandardInput<QuizFormValues>
              id="title"
              label="Quiz Title"
              control={control}
            />

            {/* Description */}
            <div className="w-full mb-4">
              <label className="block text-sm font-medium text-ink-700 mb-1">
                Description
              </label>

              <textarea
                {...register("description")}
                className={`w-full border border-ink-300 rounded-lg p-3 outline-none focus:ring-1 ${errors.description ? "focus:ring-red-500 border-red-300 focus:outline-none focus:border-red-500" : "focus:ring-primary-500 focus:outline-none focus:border-primary-500"}`}
                rows={3}
                placeholder="Enter quiz description..."
              />
              {errors.description && (
                <div className="flex items-center gap-1.5 mt-2">
                  <div className="w-1 h-1 rounded-full bg-red-500"></div>
                  <p className="text-red-500 text-xs font-medium">
                    {errors.description.message}
                  </p>
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              {/* Roadmap Select */}
            <ComboBoxForm<QuizFormValues>
                id="roadmapId"
                label="Roadmap"
                control={control}
                options={roadmaps}
                loadMoreOptions={() => loadRoadmaps(false)}
                hasMore={hasMoreRoadmaps}
                isLoading={isRoadmapsLoading}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <StandardInput<QuizFormValues>
                id="startDate"
                label="Start Time"
                type="datetime-local"
                control={control}
              />

              <StandardInput<QuizFormValues>
                id="endDate"
                label="End Time"
                type="datetime-local"
                control={control}
              />
            </div>

            {/* Visibility Toggle */}
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="visible"
                {...register("visible")}
                className="w-4 h-4 text-primary-600 rounded focus:ring-primary-500"
              />
              <label
                htmlFor="visible"
                className="text-sm font-medium text-ink-700"
              >
                Visible to students
              </label>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-4 border-t">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 border border-ink-300 rounded-lg text-ink-700 hover:bg-ink-50 transition-colors"
                disabled={isLoading}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50"
                disabled={isLoading}
              >
                {isLoading ? "Saving..." : quiz ? "Update Quiz" : "Create Quiz"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
