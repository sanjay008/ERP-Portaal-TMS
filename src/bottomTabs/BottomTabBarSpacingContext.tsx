import React, { createContext, useCallback, useContext, useState } from "react";

type BottomTabBarSpacingContextValue = {
  tabBarSpace: number;
  reportTabBarSpace: (height: number) => void;
};

const BottomTabBarSpacingContext =
  createContext<BottomTabBarSpacingContextValue | null>(null);

export const BottomTabBarSpacingProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const [tabBarSpace, setTabBarSpace] = useState(0);

  const reportTabBarSpace = useCallback((height: number) => {
    const rounded = Math.max(0, Math.round(height));
    setTabBarSpace((prev) => (prev === rounded ? prev : rounded));
  }, []);

  return (
    <BottomTabBarSpacingContext.Provider
      value={{ tabBarSpace, reportTabBarSpace }}
    >
      {children}
    </BottomTabBarSpacingContext.Provider>
  );
};

export function useReportBottomTabBarSpace() {
  const ctx = useContext(BottomTabBarSpacingContext);
  return ctx?.reportTabBarSpace;
}

export function useBottomTabBarSpacing(extra = 0): number {
  const ctx = useContext(BottomTabBarSpacingContext);
  if (!ctx || ctx.tabBarSpace <= 0) {
    return 0;
  }
  return ctx.tabBarSpace + extra;
}
