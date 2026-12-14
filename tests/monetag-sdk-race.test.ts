import { describe, expect, it, vi } from "vitest";
import { monetagClientOutcome, monetagShowErrorMessage, waitForShow } from "../src/components/AdReward";

describe("waitForShow (Monetag SDK race)", () => {
  it("resolves once show_<zone> appears after the script tag", async () => {
    const show = vi.fn(async () => undefined);
    let calls = 0;
    const getFn = () => (++calls >= 3 ? show : null);
    await expect(waitForShow("12477738", 1000, 1, getFn)).resolves.toBe(show);
  });

  it("returns null on timeout instead of resolving on tag presence", async () => {
    await expect(waitForShow("12477738", 20, 1, () => null)).resolves.toBeNull();
  });

  it("resolves immediately when the SDK global already exists", async () => {
    const show = vi.fn(async () => undefined);
    await expect(waitForShow("12477738", 1000, 1, () => show)).resolves.toBe(show);
  });
});

describe("monetagShowErrorMessage", () => {
  it("classifies no-fill separately from load timeout", () => {
    expect(monetagShowErrorMessage(new Error("Failed to verify the ad show"))).toMatch(/could not verify/);
    expect(monetagShowErrorMessage(new Error("No ads available"))).toMatch(/No ad available/);
    expect(monetagShowErrorMessage(new Error("network exploded"))).toMatch(/Ad could not be shown: network exploded/);
  });
});

describe("monetagClientOutcome", () => {
  it("undefined result is unconfirmed, never verification-pending", () => {
    expect(monetagClientOutcome(undefined)).toBe("unconfirmed");
    expect(monetagClientOutcome({})).toBe("unconfirmed");
    expect(monetagClientOutcome({ reward_event_type: "valued" })).toBe("valued");
    expect(monetagClientOutcome({ reward_event_type: "non_valued" })).toBe("non_valued");
  });
});
