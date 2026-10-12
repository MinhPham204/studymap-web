import { createContext, useContext } from "react";
import type { HocuspocusContextValue } from "./HocusProvider";

export const HocuspocusContext = createContext<HocuspocusContextValue | null>(
  null,
);

export const useHocuspocusContext = (): HocuspocusContextValue => {
  const context = useContext(HocuspocusContext);
  if (!context) {
    throw new Error(
      "useHocuspocusContext must be used within a HocuspocusProviderComponent",
    );
  }
  return context;
};
