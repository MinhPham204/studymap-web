export type NodeData = {
  label?: string;
  content?: string;
  type?: string;
  resources?: Resource[];
  [key: string]: unknown;
};

export type Resource = {
  resourceId?: string;
  fileId?: string;
  title: string;
  url?: string;
  kind?: string;
  purpose?: string;
  required?: boolean;
  order?: number;
  effectiveDeadlineAt?: string | null;
};
