// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { StrictMode, useEffect } from "react";
import { describe, expect, it, vi } from "vitest";

// A focused screen: the focus effect runs like a plain effect. The test
// can blur and refocus it by hand through `screen`.
type FocusEffect = () => void | (() => void);
const screen: { effect: FocusEffect | null; cleanup: (() => void) | void } = {
  effect: null,
  cleanup: undefined,
};
vi.mock("expo-router", () => ({
  useFocusEffect: (effect: FocusEffect) => {
    useEffect(() => {
      screen.effect = effect;
      screen.cleanup = effect();
      return () => {
        screen.cleanup?.();
      };
    }, [effect]);
  },
}));
const blur = () => act(() => void screen.cleanup?.());
const focus = () => act(() => void (screen.cleanup = screen.effect?.()));

import { asMissing, useScreenData } from "../src/screenData";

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

  it("loads again when the screen regains focus, and drops an answer that lands while blurred", async () => {
    const answers = [
      deferred<number>(),
      deferred<number>(),
      deferred<number>(),
    ];
    let n = 0;
    const { result } = renderHook(() =>
      useScreenData(() => answers[n++].promise, [], "x"),
    );
    await act(async () => {
      answers[0].resolve(1);
      await answers[0].promise;
    });
    expect(result.current.data).toBe(1);
    await blur();
    await focus();
    expect(n).toBe(2);
    await blur();
    await act(async () => {
      answers[1].resolve(2);
      await answers[1].promise;
    });
    expect(result.current.data).toBe(1);
    await focus();
    await act(async () => {
      answers[2].resolve(3);
      await answers[2].promise;
    });
    expect(result.current.data).toBe(3);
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
    const { result: c } = renderHook(() =>
      useScreenData(
        async () => {
          throw new Error("");
        },
        [],
        "Could not load.",
      ),
    );
    await waitFor(() => expect(c.current.loading).toBe(false));
    expect(c.current.error).toBe("Could not load.");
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

  it("shows the last attempt under StrictMode's double mount", async () => {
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
    // Mount, unmount, mount: the first answer is dropped, the second shown.
    expect(calls).toBe(2);
    expect(result.current.data).toBe(2);
    expect(result.current.error).toBe("");
  });
});

describe("asMissing", () => {
  class ApiError extends Error {
    constructor(
      public status: number,
      message: string,
    ) {
      super(message);
    }
  }
  it("replaces a 404 or 403 with the screen's own message", () => {
    expect(
      (asMissing(new ApiError(404, "resource not found"), "Gone.") as Error)
        .message,
    ).toBe("Gone.");
    expect(
      (
        asMissing(
          new ApiError(403, "insufficient permission"),
          "Gone.",
        ) as Error
      ).message,
    ).toBe("Gone.");
  });
  it("passes every other failure through unchanged", () => {
    const server = new ApiError(500, "internal server error");
    expect(asMissing(server, "Gone.")).toBe(server);
    const plain = new Error("offline");
    expect(asMissing(plain, "Gone.")).toBe(plain);
    expect(asMissing("string", "Gone.")).toBe("string");
  });
});
