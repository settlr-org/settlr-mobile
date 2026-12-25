import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

export type ScreenData<T> = {
  /** The last answer. Stays put while a reload is in flight. */
  data: T | undefined;
  /** True only before the first answer. */
  loading: boolean;
  /** Why the last attempt failed, for ErrorNotice; "" once one succeeds. */
  error: string;
  /** Fetch again, keeping the current data on screen. For pull to refresh and retry. */
  reload: () => Promise<void>;
};

/**
 * A screen's data as one value: loaded every time the screen gains focus,
 * again when `deps` change, and on demand. An answer from an older attempt
 * (an input changed, the screen unmounted) is dropped.
 */
export function useScreenData<T>(
  fetcher: () => Promise<T>,
  deps: readonly unknown[],
  fallback: string,
): ScreenData<T> {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // The newest fetcher and fallback, read when an attempt starts, so neither
  // changes reload's identity.
  const latest = useRef({ fetcher, fallback });
  latest.current = { fetcher, fallback };
  const attempt = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++attempt.current;
    try {
      const answer = await latest.current.fetcher();
      if (mine !== attempt.current) return;
      setData(answer);
      setError("");
    } catch (cause) {
      if (mine !== attempt.current) return;
      setError(
        cause instanceof Error && cause.message
          ? cause.message
          : latest.current.fallback,
      );
    } finally {
      if (mine === attempt.current) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
      return () => {
        // Whatever is in flight answers to nobody.
        attempt.current += 1;
      };
    }, [reload, ...deps]),
  );

  return { data, loading, error, reload };
}

/**
 * `cause` as the screen's own `message` when the record is gone or off limits
 * (an ApiError with status 404 or 403), so the screen can offer a way back
 * instead of a retry.
 */
export function asMissing(cause: unknown, message: string): unknown {
  const status =
    cause instanceof Error && "status" in cause ? cause.status : undefined;
  return status === 404 || status === 403 ? new Error(message) : cause;
}
