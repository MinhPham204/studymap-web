const COLORS = [
  "#F87171",
  "#33b1ff",
  "#34D399",
  "#FBBF24",
  "#A78BFA",
  "#F472B6",
];

export function formatUserName(name: string) {
  const maxWidth = 100;
  const charWidth = 7;

  let displayName = name;
  let textWidth = name.length * charWidth;

  if (textWidth > maxWidth) {
    displayName = name.slice(0, Math.floor(maxWidth / charWidth)) + "...";
    textWidth = displayName.length * charWidth;
  }

  return { displayName, textWidth };
}

export function getColorByUserId(userId: string) {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return COLORS[Math.abs(hash) % COLORS.length];
}
