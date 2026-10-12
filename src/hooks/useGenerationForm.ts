import { useState } from "react";
import type { GenerationJobResponse } from "../types/dto/generation.dto";
import { GenerationJobService } from "../service/generation.service";

interface GenerationFormData {
  topic: string;
  description?: string;
  maxNodes?: number;
  difficulty?: string;
}

interface UseGenerationFormOptions {
  onSuccess?: (jobId: string, response: GenerationJobResponse) => void;
  onError?: (error: string) => void;
}

export const useGenerationForm = (options: UseGenerationFormOptions = {}) => {
  const [formData, setFormData] = useState<GenerationFormData>({
    topic: "",
    description: "",
    maxNodes: 15,
    difficulty: "INTERMEDIATE",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);

  const validateForm = (): string | null => {
    if (!formData.topic.trim()) {
      return "Topic is required";
    }
    if (formData.topic.length > 200) {
      return "Topic must be less than 200 characters";
    }
    if (formData.description && formData.description.length > 1000) {
      return "Description must be less than 1000 characters";
    }
    if (formData.maxNodes && (formData.maxNodes < 5 || formData.maxNodes > 50)) {
      return "Max nodes must be between 5 and 50";
    }
    return null;
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) {
      e.preventDefault();
    }

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      options.onError?.(validationError);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const response = await GenerationJobService.submitGeneration({
        topic: formData.topic,
        description: formData.description,
        maxNodes: formData.maxNodes,
        difficulty: formData.difficulty,
      });

      if (response.result?.jobId) {
        setJobId(response.result.jobId);
        options.onSuccess?.(response.result.jobId, response.result);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to submit generation request";
      setError(message);
      options.onError?.(message);
    } finally {
      setLoading(false);
    }
  };

  const updateField = (field: keyof GenerationFormData, value: unknown) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const reset = () => {
    setFormData({
      topic: "",
      description: "",
      maxNodes: 15,
      difficulty: "INTERMEDIATE",
    });
    setError(null);
    setJobId(null);
  };

  const isValid = !validateForm();

  return {
    formData,
    loading,
    error,
    jobId,
    updateField,
    handleSubmit,
    reset,
    isValid,
  };
};
