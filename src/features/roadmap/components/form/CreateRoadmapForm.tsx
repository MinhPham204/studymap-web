import { yupResolver } from "@hookform/resolvers/yup";
import type { AxiosError } from "axios";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { FaCirclePlus } from "react-icons/fa6";
import { IoCloseSharp, IoSparkles } from "react-icons/io5";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import RoadmapCategoryPicker from "./RoadmapCategoryPicker";
import StandardInput from "../../../../components/StandardInput/StandardInput";
import { RoadmapService } from "../../../../service/roadmap.service";
import type {
  CreateRoadmapRequest,
  RoadmapCategory,
} from "../../../../types/dto/roadmap.dto";
import {
  ROADMAP_CREATE_DRAFT_STORAGE_KEY,
  ROADMAP_CREATE_MODAL_OPEN_STORAGE_KEY,
  ROADMAP_DESCRIPTION_MAX_LENGTH,
  roadmapFormDefaultValues,
  roadmapFormSchema,
} from "./roadmap-form.config";

const getInitialRoadmapFormValues = (): CreateRoadmapRequest => {
  try {
    const savedDraft = localStorage.getItem(ROADMAP_CREATE_DRAFT_STORAGE_KEY);
    if (!savedDraft) {
      return roadmapFormDefaultValues;
    }

    const parsedDraft = JSON.parse(savedDraft) as Partial<CreateRoadmapRequest>;
    return {
      ...roadmapFormDefaultValues,
      ...parsedDraft,
      teacherIds: [],
      studentIds: [],
    };
  } catch {
    return roadmapFormDefaultValues;
  }
};

function CreateRoadmapForm({
  setOpen,
  onLimitReached,
}: {
  setOpen: (open: boolean) => void;
  onLimitReached?: () => void;
}) {
  const navigate = useNavigate();
  const [roadmapCategories, setRoadmapCategories] = useState<RoadmapCategory[]>(
    [],
  );
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const initialValues = useMemo(() => getInitialRoadmapFormValues(), []);
  const { control, handleSubmit, formState, watch } =
    useForm<CreateRoadmapRequest>({
      defaultValues: initialValues,
      resolver: yupResolver(roadmapFormSchema),
      mode: "onTouched",
    });

  const descriptionValue = watch("description") ?? "";

  useEffect(() => {
    const subscription = watch((value) => {
      localStorage.setItem(
        ROADMAP_CREATE_DRAFT_STORAGE_KEY,
        JSON.stringify({
          ...roadmapFormDefaultValues,
          ...value,
          teacherIds: [],
          studentIds: [],
        }),
      );
    });

    return () => subscription.unsubscribe();
  }, [watch]);

  const fetchRoadmapCategories = async () => {
    try {
      setIsLoadingCategories(true);
      setCategoriesError(null);
      const response = await RoadmapService.getRoadmapCategories();
      setRoadmapCategories(response.result || []);
    } catch (error) {
      console.error("Error fetching roadmap categories:", error);
      setCategoriesError("Could not load categories. Please try again.");
    } finally {
      setIsLoadingCategories(false);
    }
  };

  useEffect(() => {
    fetchRoadmapCategories();
  }, []);

  const clearSavedDraft = () => {
    localStorage.removeItem(ROADMAP_CREATE_DRAFT_STORAGE_KEY);
    sessionStorage.removeItem(ROADMAP_CREATE_MODAL_OPEN_STORAGE_KEY);
  };

  const closeForm = () => {
    clearSavedDraft();
    setOpen(false);
  };

  const getErrorMessage = (error: unknown) => {
    const axiosError = error as AxiosError<{
      code?: number;
      message?: string;
    }>;
    const status = axiosError.response?.status;
    const code = axiosError.response?.data?.code;

    if (status === 401) {
      return "Your session expired. Please sign in again. Your draft has been kept.";
    }

    if (status === 403) {
      return "Your account does not have permission to create roadmaps.";
    }

    if (code === 1002) {
      return "The server rejected the current title or description length. Try shortening the text and submit again.";
    }

    return (
      axiosError.response?.data?.message ||
      "We could not create the roadmap right now. Please try again."
    );
  };

  const handleCreateRoadmap = async (data: CreateRoadmapRequest) => {
    try {
      setIsSubmitting(true);
      const response = await RoadmapService.createRoadmap({
        ...data,
        name: data.name.trim(),
        description: data.description.trim(),
        teacherIds: [],
        studentIds: [],
      });

      const id = response?.result?.id;
      toast.success("Roadmap created successfully.");
      clearSavedDraft();
      setOpen(false);

      if (id) {
        navigate(`/roadmap/edt/${id}`);
      }
    } catch (error) {
      console.error("Error creating roadmap:", error);
      const axiosError = error as AxiosError<{ code?: number }>;
      if (
        axiosError.response?.status === 402 ||
        axiosError.response?.data?.code === 1025
      ) {
        setOpen(false);
        onLimitReached?.();
      } else {
        toast.error(getErrorMessage(error));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex max-h-[90vh] w-[600px] flex-col overflow-hidden rounded-xl bg-white shadow-lg">
      <div className="flex flex-shrink-0 items-center justify-between border-b border-ink-100 px-6 py-4">
        <div>
          <h2 className="text-base font-semibold text-ink-900">Create New Roadmap</h2>
          <p className="mt-1 text-xs text-ink-500">
            Add a title, detailed description, and category to get started.
          </p>
        </div>
        <button
          onClick={closeForm}
          className="rounded-lg p-2 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-700"
        >
          <IoCloseSharp className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <StandardInput
          id="name"
          label="Roadmap name"
          control={control}
          required
        />

        <div className="flex flex-col gap-2">
          <label
            htmlFor="description"
            className="text-sm font-semibold text-ink-700"
          >
            Description <span className="text-red-500">*</span>
          </label>
          <textarea
            id="description"
            {...control.register("description")}
            rows={5}
            maxLength={ROADMAP_DESCRIPTION_MAX_LENGTH}
            className={`
              w-full resize-none rounded-xl border bg-ink-50 px-4 py-3 text-sm outline-none transition-all
              ${
                formState.errors.description
                  ? "border-red-500 focus:border-red-500"
                  : "border-primary-200 focus:border-primary-500 focus:bg-white"
              }
            `}
            placeholder="Describe the goal, learner audience, and the scope of this roadmap..."
          />
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-ink-500">
              Use this space for course scope, outcomes, or study notes.
            </p>
            <p className="text-xs text-ink-400">
              {descriptionValue.length}/{ROADMAP_DESCRIPTION_MAX_LENGTH}
            </p>
          </div>
          {formState.errors.description && (
            <div className="mt-2 flex items-center gap-1.5">
              <div className="h-1 w-1 rounded-full bg-red-500"></div>
              <p className="text-xs font-medium text-red-500">
                {formState.errors.description.message}
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-ink-700" htmlFor="roadmap-category-trigger">Category <span className="text-red-500">*</span></label>
          <Controller control={control} name="roadmapCategoryId" render={({ field, fieldState }) => (
            <RoadmapCategoryPicker categories={roadmapCategories} value={field.value} onChange={field.onChange}
              disabled={isLoadingCategories || roadmapCategories.length === 0} invalid={Boolean(fieldState.error)} />
          )} />
          {formState.errors.roadmapCategoryId && <p className="text-xs font-medium text-red-500">{formState.errors.roadmapCategoryId.message}</p>}
        </div>

        {categoriesError && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            <div className="flex items-center justify-between gap-3">
              <span>{categoriesError}</span>
              <button
                type="button"
                onClick={fetchRoadmapCategories}
                className="font-semibold text-amber-900 hover:underline"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {!isLoadingCategories && !categoriesError && roadmapCategories.length === 0 && (
          <div className="rounded-xl border border-ink-200 bg-ink-50 p-3 text-sm text-ink-600">
            No categories are available yet. Please try again later.
          </div>
        )}

        <div className="rounded-xl border border-primary-100 bg-primary-50 p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary-100">
              <IoSparkles className="h-4 w-4 text-primary-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-primary-900">Pro tip</p>
              <p className="mt-0.5 text-xs text-primary-700">
                A clear title and a detailed description make the roadmap easier
                to share and revisit after sign-in recovery.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-shrink-0 items-center justify-end gap-3 border-t border-ink-100 bg-ink-50 px-6 py-4">
        <button
          onClick={closeForm}
          disabled={isSubmitting}
          className="rounded-xl px-5 py-2.5 font-medium text-ink-600 transition-colors hover:bg-ink-200 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit(handleCreateRoadmap)}
          disabled={
            isSubmitting ||
            isLoadingCategories ||
            roadmapCategories.length === 0
          }
          className="flex items-center gap-2 rounded-xl border border-ink-900 px-6 py-2.5 font-semibold text-ink-900 transition-all hover:bg-ink-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          <FaCirclePlus className="h-4 w-4" />
          {isSubmitting ? "Creating..." : "Create Roadmap"}
        </button>
      </div>
    </div>
  );
}

export default CreateRoadmapForm;
