export function isValidNewAssignment(title: string, instructions: string) {
  return Boolean(title.trim() && instructions.trim());
}
