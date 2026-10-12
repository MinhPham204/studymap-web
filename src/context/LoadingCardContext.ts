import React from "react";

export type LoadingCardContextType = {
  onStartLoading: () => void;
  onStopLoading: (detailUrls: string) => void;
};

export const LoadingCardContext = React.createContext<
  LoadingCardContextType | undefined
>(undefined);

export function useLoadingCard() {
  const context = React.useContext(LoadingCardContext);
  if (!context) {
    throw new Error("useLoadingCard must be used within a LoadingCardProvider");
  }
  return context;
}
