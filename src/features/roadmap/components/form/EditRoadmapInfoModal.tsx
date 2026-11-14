import { yupResolver } from "@hookform/resolvers/yup";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { IoCloseSharp } from "react-icons/io5";
import { toast } from "react-toastify";
import * as Y from "yjs";
import FloatingSelect from "../../../../components/FloatingSelect/FloatingSelect";
import StandardInput from "../../../../components/StandardInput/StandardInput";
import { RoadmapService } from "../../../../service/roadmap.service";
import { useHocuspocusContext } from "../../context/HocuspocusContext";
import type {
  CreateRoadmapRequest,
  RoadmapCategory,
  RoadmapInfo,
} from "../../../../types/dto/roadmap.dto";
import {
  ROADMAP_DESCRIPTION_MAX_LENGTH,
  roadmapFormSchema,
} from "./roadmap-form.config";

type RoadmapInfoForm = Pick<
  CreateRoadmapRequest,
  "name" | "description" | "roadmapCategoryId"
>;

const editRoadmapInfoSchema = roadmapFormSchema.pick([
  "name",
  "description",
  "roadmapCategoryId",
]);

function EditRoadmapInfoModal({
  roadmapInfo,
  roadmapInfoMap,
  setOpen,
}: {
  roadmapInfo: RoadmapInfo | null;
  roadmapInfoMap: Y.Map<RoadmapInfo> | null;
  setOpen: (open: boolean) => void;
}) {
  const [roadmapCategories, setRoadmapCategories] = useState<RoadmapCategory[]>(
    [],
  );
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [previousCheckpointId, setPreviousCheckpointId] = useState<string | null>(null);
  const { persistenceStatus, savedCheckpoint } = useHocuspocusContext();

  const { control, handleSubmit, formState, watch } = useForm<RoadmapInfoForm>({
    defaultValues: {
      name: roadmapInfo?.name ?? "",
      description: roadmapInfo?.description ?? "",
      roadmapCategoryId: roadmapInfo?.category?.id ?? "",
    },
    resolver: yupResolver(editRoadmapInfoSchema),
    mode: "onTouched",
  });

  const descriptionValue = watch("description") ?? "";

  useEffect(() => {
    if (!isSavingDraft) return;

    if (persistenceStatus === "error") {
      setIsSavingDraft(false);
      toast.error("Draft save failed. Your changes remain in the editor; try saving again.");
      return;
    }

    if (
      persistenceStatus === "saved" &&
      savedCheckpoint &&
      savedCheckpoint.checkpointId !== previousCheckpointId
    ) {
      setIsSavingDraft(false);
      setOpen(false);
      toast.success("Draft details saved.", {
        position: "top-right",
        autoClose: 3000,
      });
    }
  }, [isSavingDraft, persistenceStatus, previousCheckpointId, savedCheckpoint, setOpen]);

  const handleUpdateInforRoadmap = async (data: RoadmapInfoForm) => {
    const updateCategory = roadmapCategories.find(
      (c) => c.id === data.roadmapCategoryId,
    );
    if (!updateCategory || !roadmapInfoMap) {
      toast.error("Please choose a valid category before saving.");
      return;
    }

    const updatedRoadmapInfo: RoadmapInfo = {
      name: data.name.trim(),
      description: data.description.trim(),
      category: updateCategory,
    };

    setPreviousCheckpointId(savedCheckpoint?.checkpointId ?? null);
    setIsSavingDraft(true);
    roadmapInfoMap.set("roadmapInfo", updatedRoadmapInfo);
  };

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

  return (
    <div className="flex w-[520px] flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
      <div className="bg-ink-900 px-6 py-5">
        <div className="flex flex-row items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">Edit Draft Details</h2>
            <p className="mt-1 text-sm text-primary-100">
              Changes are saved to the Draft. Publish to make them visible to learners.
            </p>
          </div>
          <button
            onClick={() => setOpen(false)}
            disabled={isSavingDraft}
            className="rounded-xl bg-white/10 p-2 transition-colors hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <IoCloseSharp className="h-5 w-5 text-white" />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-5 p-6">
        <div className="flex flex-col gap-2">
          <StandardInput
            id="name"
            label="Roadmap name"
            control={control}
            required
          />
        </div>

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
            placeholder="Describe what this roadmap is about..."
          />
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-ink-500">
              Keep the summary clear so collaborators understand the roadmap goal.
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

        <FloatingSelect
          id="roadmapCategoryId"
          label="Category"
          theme="light"
          control={control}
          loading={isLoadingCategories}
          disabled={isLoadingCategories || roadmapCategories.length === 0}
          required
          placeholder="Choose a category"
          options={roadmapCategories.map((category) => ({
            label: category.name,
            value: category.id,
          }))}
        />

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
      </div>

      <div className="flex flex-row justify-end gap-3 border-t border-ink-100 bg-ink-50 px-6 py-4">
        <button
          onClick={() => setOpen(false)}
          disabled={isSavingDraft}
          className="rounded-xl border border-ink-300 px-6 py-2.5 text-sm font-semibold text-ink-600 transition-all hover:border-ink-900 hover:text-ink-900 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit(handleUpdateInforRoadmap)}
          disabled={isLoadingCategories || roadmapCategories.length === 0 || isSavingDraft}
          className="rounded-xl border border-ink-900 px-6 py-2.5 text-sm font-semibold text-ink-900 transition-all hover:bg-ink-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSavingDraft ? "Saving to Draft…" : "Save to Draft"}
        </button>
      </div>
    </div>
  );
}

export default EditRoadmapInfoModal;
