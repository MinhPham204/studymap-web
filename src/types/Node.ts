export type NodeData = {
  label?: string;
  content?: string;
  type?: string;
  resources?: Resource[];
  [key: string]: unknown;
};

export type Resource = {
  title: string;
  url: string;
};
