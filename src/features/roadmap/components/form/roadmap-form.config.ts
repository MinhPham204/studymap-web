import * as yup from 'yup';
import type { CreateRoadmapRequest } from '../../../../types/dto/roadmap.dto';

export const ROADMAP_NAME_MAX_LENGTH = 100;
export const ROADMAP_DESCRIPTION_MAX_LENGTH = 500;
export const ROADMAP_CREATE_DRAFT_STORAGE_KEY = 'memap:roadmap:create:draft';
export const ROADMAP_CREATE_MODAL_OPEN_STORAGE_KEY =
  'memap:roadmap:create:modal-open';

export const roadmapFormDefaultValues: CreateRoadmapRequest = {
  name: '',
  description: '',
  roadmapCategoryId: '',
  teacherIds: [],
  studentIds: [],
};

export const roadmapFormSchema = yup.object({
  name: yup
    .string()
    .trim()
    .required('Please enter a roadmap name.')
    .min(3, 'Roadmap name must be at least 3 characters.')
    .max(
      ROADMAP_NAME_MAX_LENGTH,
      `Roadmap name must be at most ${ROADMAP_NAME_MAX_LENGTH} characters.`,
    ),
  description: yup
    .string()
    .trim()
    .required('Please enter a description.')
    .min(3, 'Description must be at least 3 characters.')
    .max(
      ROADMAP_DESCRIPTION_MAX_LENGTH,
      `Description must be at most ${ROADMAP_DESCRIPTION_MAX_LENGTH} characters.`,
    ),
  roadmapCategoryId: yup.string().trim().required('Please choose a category.'),
  teacherIds: yup.array().of(yup.string().required()).default([]),
  studentIds: yup.array().of(yup.string().required()).default([]),
});
