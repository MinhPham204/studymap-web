export type DraftCard = { frontContent: string; backContent: string; hint: string };

export const validateDraftCards = (cards: DraftCard[]) => cards.length > 0 && cards.every((card) =>
  (!card.frontContent.trim() && !card.backContent.trim() && !card.hint.trim()) ||
  Boolean(card.frontContent.trim() && card.backContent.trim()),
);
