// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { StrictMode, useEffect } from "react";
import { describe, expect, it, vi } from "vitest";

// A focused screen: the focus effect runs like a plain effect.
vi.mock("expo-router", () => ({
  useFocusEffect: (effect: () => void | (() => void)) => {
    useEffect(effect, [effect]);
  },
}));

import { useScreenData } from "../src/screenData";

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

describe("useScreenData", () => {
  it("loads when the screen gains focus", async () => {
    const { result } = renderHook(() =>
      useScreenData(async () => ({ n: 1 }), [], "Could not load."),
    );
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toEqual({ n: 1 });
    expect(result.current.error).toBe("");
  });

  it("shows the error's message, or the fallback when there is none", async () => {
    const { result: a } = renderHook(() =>
      useScreenData(
        async () => {
          throw new Error("Network request failed");
        },
        [],
        "Could not load.",
      ),
    );
    await waitFor(() => expect(a.current.loading).toBe(false));
    expect(a.current.error).toBe("Network request failed");
    const { result: b } = renderHook(() =>
      useScreenData(
        async () => {
          throw "nope";
        },
        [],
        "Could not load.",
      ),
    );
    await waitFor(() => expect(b.current.loading).toBe(false));
    expect(b.current.error).toBe("Could not load.");
  });

  it("refetches when an input changes and drops the stale answer", async () => {
    const first = deferred<string>();
    const second = deferred<string>();
    const { result, rerender } = renderHook(
      ({ key }: { key: number }) =>
        useScreenData(
          () => (key === 1 ? first.promise : second.promise),
          [key],
          "x",
        ),
      { initialProps: { key: 1 } },
    );
    rerender({ key: 2 });
    await act(async () => {
      second.resolve("second");
      await second.promise;
    });
    await act(async () => {
      first.resolve("first");
      await first.promise;
    });
    expect(result.current.data).toBe("second");
  });

  it("keeps the data on a failed reload and clears the error on the next", async () => {
    let attempt = 0;
    const { result } = renderHook(() =>
      useScreenData(
        async () => {
          attempt += 1;
          if (attempt === 2) throw new Error("flaky");
          return attempt;
        },
        [],
        "x",
      ),
    );
    await waitFor(() => expect(result.current.data).toBe(1));
    await act(() => result.current.reload());
    expect(result.current.error).toBe("flaky");
    expect(result.current.data).toBe(1);
    expect(result.current.loading).toBe(false);
    await act(() => result.current.reload());
    expect(result.current.error).toBe("");
    expect(result.current.data).toBe(3);
  });

  it("settles once under StrictMode's double mount", async () => {
    let calls = 0;
    const { result } = renderHook(
      () =>
        useScreenData(
          async () => {
            calls += 1;
            return calls;
          },
          [],
          "x",
        ),
      { wrapper: StrictMode },
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toBe(calls);
    expect(result.current.error).toBe("");
  });
});
