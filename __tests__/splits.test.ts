import { describe, expect, it } from "vitest";
import {
  buildSplits,
  participantAmount,
  shareOf,
  SPLIT_LABELS,
  SPLIT_MODES,
  splitDefaults,
  splitUnit,
  splitValuesOf,
  toMajor,
  toMinor,
} from "../src/splits";

describe("toMinor", () => {
  it("parses a major-unit amount into minor units", () => {
    expect(toMinor("12.34")).toBe(1234);
    expect(toMinor(" 1,234.5 ")).toBe(123450);
    expect(toMinor("0.29")).toBe(29);
  });
  it("is NaN for empty or non-numeric input", () => {
    expect(toMinor("")).toBeNaN();
    expect(toMinor("abc")).toBeNaN();
    expect(toMinor(undefined)).toBeNaN();
    expect(toMinor(null)).toBeNaN();
  });
});

describe("splitDefaults", () => {
  it("has nothing to prefill for an equal split", () => {
    expect(splitDefaults("EQUAL", ["a", "b"], 1000)).toEqual({});
  });
  it("gives everyone one share", () => {
    expect(splitDefaults("SHARES", ["a", "b"], 1000)).toEqual({
      a: "1",
      b: "1",
    });
  });
  it("spreads an exact split evenly, remainder to the first participants", () => {
    expect(splitDefaults("EXACT", ["a", "b", "c"], 1000)).toEqual({
      a: "3.34",
      b: "3.33",
      c: "3.33",
    });
  });
  it("spreads percentages to two decimals summing to 100", () => {
    const d = splitDefaults("PERCENTAGE", ["a", "b", "c"], 1000);
    expect(
      Object.values(d)
        .map(Number)
        .reduce((s, v) => s + v, 0),
    ).toBeCloseTo(100, 6);
    expect(d.a).toBe("33.34");
  });
  it("leaves fields blank without a usable total", () => {
    expect(splitDefaults("EXACT", ["a"], NaN)).toEqual({ a: "" });
    expect(splitDefaults("PERCENTAGE", ["a"], 0)).toEqual({ a: "" });
  });
});

describe("buildSplits", () => {
  it("rejects an empty participant list", () => {
    expect(buildSplits("EQUAL", [], {}, 1000)).toEqual({
      ok: false,
      error: "Select at least one participant.",
    });
  });
  it("builds an equal split from the participants alone", () => {
    expect(buildSplits("EQUAL", ["a", "b"], { a: "junk" }, 1000)).toEqual({
      ok: true,
      splits: [{ user_id: "a" }, { user_id: "b" }],
    });
  });
  it("builds exact splits in minor units when they add up", () => {
    expect(
      buildSplits("EXACT", ["a", "b"], { a: "6.66", b: "3.34" }, 1000),
    ).toEqual({
      ok: true,
      splits: [
        { user_id: "a", amount: 666 },
        { user_id: "b", amount: 334 },
      ],
    });
  });
  it("rejects exact splits that do not add up to the total", () => {
    expect(
      buildSplits("EXACT", ["a", "b"], { a: "6.66", b: "3.33" }, 1000),
    ).toEqual({
      ok: false,
      error: "Exact amounts must add up to the expense total.",
    });
  });
  it("rejects a missing, zero or non-numeric exact value", () => {
    expect(buildSplits("EXACT", ["a", "b"], { a: "10" }, 1000).ok).toBe(false);
    expect(buildSplits("EXACT", ["a", "b"], { a: "10", b: "0" }, 1000).ok).toBe(
      false,
    );
    expect(buildSplits("EXACT", ["a", "b"], { a: "x", b: "10" }, 1000)).toEqual(
      {
        ok: false,
        error: "Enter a valid amount for every participant.",
      },
    );
  });
  it("builds percentage splits that add up to 100 within rounding", () => {
    expect(
      buildSplits(
        "PERCENTAGE",
        ["a", "b", "c"],
        { a: "33.33", b: "33.33", c: "33.34" },
        1000,
      ),
    ).toEqual({
      ok: true,
      splits: [
        { user_id: "a", percentage: 33.33 },
        { user_id: "b", percentage: 33.33 },
        { user_id: "c", percentage: 33.34 },
      ],
    });
  });
  it("rejects percentages that do not add up to 100 the way the API counts", () => {
    const error = "Percentages must add up to 100%.";
    expect(
      buildSplits("PERCENTAGE", ["a", "b"], { a: "50", b: "40" }, 1000),
    ).toEqual({ ok: false, error });
    // Each value rounds to a hundredth first, so these make 99.99.
    expect(
      buildSplits(
        "PERCENTAGE",
        ["a", "b", "c"],
        { a: "33.333", b: "33.333", c: "33.334" },
        1000,
      ),
    ).toEqual({ ok: false, error });
    expect(
      buildSplits("PERCENTAGE", ["a", "b"], { a: "0.29", b: "99.71" }, 1000).ok,
    ).toBe(true);
  });
  it("rejects a zero or blank percentage", () => {
    expect(
      buildSplits("PERCENTAGE", ["a", "b"], { a: "100", b: "0" }, 1000),
    ).toEqual({
      ok: false,
      error: "Enter a valid percentage for every participant.",
    });
    expect(buildSplits("PERCENTAGE", ["a", "b"], { a: "100" }, 1000).ok).toBe(
      false,
    );
  });
  it("builds share splits from whole, positive share counts", () => {
    expect(buildSplits("SHARES", ["a", "b"], { a: "2", b: "1" }, 1000)).toEqual(
      {
        ok: true,
        splits: [
          { user_id: "a", shares: 2 },
          { user_id: "b", shares: 1 },
        ],
      },
    );
  });
  it("rejects zero, fractional or blank shares", () => {
    const error = "Give every selected person at least one share.";
    expect(buildSplits("SHARES", ["a", "b"], { a: "1", b: "0" }, 1000)).toEqual(
      { ok: false, error },
    );
    expect(
      buildSplits("SHARES", ["a", "b"], { a: "1.5", b: "1" }, 1000),
    ).toEqual({ ok: false, error });
    expect(buildSplits("SHARES", ["a", "b"], { a: "1" }, 1000)).toEqual({
      ok: false,
      error,
    });
  });
  it("needs a positive total for an exact split", () => {
    expect(buildSplits("EXACT", ["a"], { a: "0" }, 0)).toEqual({
      ok: false,
      error: "Enter an amount greater than 0.",
    });
  });
});

describe("participantAmount", () => {
  const base = { amount: 1000, split_mode: "EQUAL" };
  it("is null without splits and 0 for a non-participant", () => {
    expect(participantAmount({ ...base, splits: [] }, "a")).toBeNull();
    expect(participantAmount({ ...base }, "a")).toBeNull();
    expect(
      participantAmount({ ...base, splits: [{ user_id: "b" }] }, "a"),
    ).toBe(0);
  });
  it("divides an equal split, rounding to a minor unit", () => {
    const splits = [{ user_id: "a" }, { user_id: "b" }, { user_id: "c" }];
    expect(participantAmount({ ...base, splits }, "a")).toBe(333);
  });
  it("reads exact amounts and derives percentage and share amounts", () => {
    expect(
      participantAmount(
        {
          amount: 1000,
          split_mode: "EXACT",
          splits: [{ user_id: "a", amount: 250 }],
        },
        "a",
      ),
    ).toBe(250);
    expect(
      participantAmount(
        {
          amount: 1000,
          split_mode: "PERCENTAGE",
          splits: [{ user_id: "a", percentage: 33.33 }],
        },
        "a",
      ),
    ).toBe(333);
    expect(
      participantAmount(
        {
          amount: 1000,
          split_mode: "SHARES",
          splits: [
            { user_id: "a", shares: 2 },
            { user_id: "b", shares: 1 },
          ],
        },
        "a",
      ),
    ).toBe(667);
  });
  it("is null when the rule lacks its value", () => {
    expect(
      participantAmount(
        { amount: 1000, split_mode: "EXACT", splits: [{ user_id: "a" }] },
        "a",
      ),
    ).toBeNull();
    expect(
      participantAmount(
        { amount: 1000, split_mode: "SHARES", splits: [{ user_id: "a" }] },
        "a",
      ),
    ).toBeNull();
  });
});

describe("shareOf", () => {
  it("is the participant amount, or 0 when that is unknown", () => {
    expect(
      shareOf(
        {
          amount: 1000,
          split_mode: "EXACT",
          splits: [{ user_id: "a", amount: 400 }],
        },
        "a",
      ),
    ).toBe(400);
    expect(shareOf({ amount: 1000, split_mode: "EQUAL" }, "a")).toBe(0);
    expect(
      shareOf(
        { amount: 1000, split_mode: "EQUAL", splits: [{ user_id: "b" }] },
        "a",
      ),
    ).toBe(0);
  });
});

describe("toMajor", () => {
  it("is the major-unit string an input holds", () => {
    expect(toMajor(1250)).toBe("12.5");
    expect(toMajor(100)).toBe("1");
    expect(toMajor(0)).toBe("0");
    expect(toMinor(toMajor(123456))).toBe(123456);
  });
});

describe("splitUnit and SPLIT_LABELS", () => {
  it("names the unit each mode is typed in", () => {
    expect(splitUnit("EXACT", "NPR")).toBe("NPR");
    expect(splitUnit("PERCENTAGE", "NPR")).toBe("%");
    expect(splitUnit("SHARES", "NPR")).toBe("shares");
    expect(splitUnit("EQUAL", "NPR")).toBe("");
  });
  it("has a label set for every mode", () => {
    for (const mode of SPLIT_MODES) {
      expect(SPLIT_LABELS[mode].short).toBeTruthy();
      expect(SPLIT_LABELS[mode].title).toMatch(/^Split /);
    }
    expect(SPLIT_LABELS.EXACT.prompt("NPR")).toBe("Enter each share in NPR");
    expect(SPLIT_LABELS.EQUAL.prompt("NPR")).toBe("");
  });
});

describe("splitValuesOf", () => {
  it("is empty for an equal split or one without splits", () => {
    expect(
      splitValuesOf({
        amount: 1000,
        split_mode: "EQUAL",
        splits: [{ user_id: "a" }],
      }),
    ).toEqual({});
    expect(splitValuesOf({ amount: 1000, split_mode: "EXACT" })).toEqual({});
  });
  it("holds each mode's value as typed text", () => {
    expect(
      splitValuesOf({
        amount: 1000,
        split_mode: "EXACT",
        splits: [{ user_id: "a", amount: 650 }, { user_id: "b" }],
      }),
    ).toEqual({ a: "6.5" });
    expect(
      splitValuesOf({
        amount: 1000,
        split_mode: "PERCENTAGE",
        splits: [{ user_id: "a", percentage: 33.33 }],
      }),
    ).toEqual({ a: "33.33" });
    expect(
      splitValuesOf({
        amount: 1000,
        split_mode: "SHARES",
        splits: [{ user_id: "a", shares: 2 }],
      }),
    ).toEqual({ a: "2" });
  });
});
