import { useEffect, useMemo, useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  useColorScheme,
} from "react-native";
import { palettes, type Palette } from "./theme.generated";

export type { Palette };
export type Scheme = "light" | "dark";

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48 } as const;
export const radius = { sm: 8, md: 14, lg: 22, pill: 999 } as const;
export const control = { md: 44, sm: 36, lg: 52 } as const;

const serif = Platform.select({
  ios: "Georgia",
  android: "serif",
  default: "Georgia",
});
const mono = Platform.select({
  ios: "Menlo",
  android: "monospace",
  default: "monospace",
});

/** The type scale from the layout spec. Amounts use `data`. */
export const type = StyleSheet.create({
  display: {
    fontFamily: serif,
    fontSize: 32,
    lineHeight: 36,
    fontWeight: "500",
  },
  title: { fontFamily: serif, fontSize: 22, lineHeight: 28, fontWeight: "500" },
  heading: { fontSize: 17, lineHeight: 24, fontWeight: "600" },
  body: { fontSize: 16, lineHeight: 24 },
  meta: { fontSize: 14, lineHeight: 20 },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600",
    letterSpacing: 0.6,
  },
  data: { fontFamily: mono, fontVariant: ["tabular-nums"] },
});

/** Colours for the current scheme, from the shared theme tokens. */
export function useTheme(): { colors: Palette; scheme: Scheme } {
  const scheme: Scheme = useColorScheme() === "dark" ? "dark" : "light";
  return { colors: palettes[scheme], scheme };
}

/**
 * Styles that depend on the scheme: `const useStyles = createStyles((c) => ({ card: { backgroundColor: c.surface } }))`,
 * then `const s = useStyles()` in the component. Built once per scheme.
 */
type StyleMap = Parameters<typeof StyleSheet.create>[0];
export function createStyles<T extends StyleMap>(
  factory: (colors: Palette, scheme: Scheme) => T,
) {
  const cache: Partial<Record<Scheme, T>> = {};
  return function useStyles(): T {
    const { colors, scheme } = useTheme();
    return useMemo(() => {
      if (!cache[scheme])
        cache[scheme] = StyleSheet.create(factory(colors, scheme));
      return cache[scheme] as T;
    }, [colors, scheme]);
  };
}

/**
 * True while the device asks for reduced motion; animations then run with
 * duration 0. Follows the setting while mounted.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => mounted && setReduced(enabled))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

export const shadow = (colors: Palette) => ({
  shadowColor: colors.shadowColor,
  shadowOpacity: 1,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 3,
});
