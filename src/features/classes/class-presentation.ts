export const CLASS_COLORS = [
  { id: "blue", label: "Blue", swatch: "bg-primary-700", avatar: "bg-primary-100 text-primary-800 dark:bg-primary-950 dark:text-primary-100" },
  { id: "violet", label: "Violet", swatch: "bg-violet-600", avatar: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-100" },
  { id: "teal", label: "Teal", swatch: "bg-teal-600", avatar: "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-100" },
  { id: "amber", label: "Amber", swatch: "bg-amber-500", avatar: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100" },
  { id: "rose", label: "Rose", swatch: "bg-rose-600", avatar: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-100" },
  { id: "slate", label: "Slate", swatch: "bg-slate-500", avatar: "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-100" },
] as const;

export function classColorAvatar(colorId?: string | null) {
  return CLASS_COLORS.find(color => color.id === colorId)?.avatar ?? CLASS_COLORS[0].avatar;
}

export function classInitials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(word => word[0]?.toLocaleUpperCase()).join("") || "C";
}
