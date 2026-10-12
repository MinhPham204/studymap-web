export interface GlossaryEntryApiItem {
  id: string;
  roadmapId: string;
  term: string;
  definition: string;
  createdBy: string;
  createdDate: string;
  updatedDate: string;
}

export interface GlossaryEntryFormData {
  term: string;
  definition: string;
}
