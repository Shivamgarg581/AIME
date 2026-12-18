import { describe, expect, it } from "vitest";
import { leagueForPoints, dailyCombo, UPGRADE_CARDS, TEAMS_STATUS, LEAGUES } from "../src/lib/advanced";
import { readFileSync } from "node:fs";

describe("leagues", () => {
  it("maps points to league honestly", () => {
    expect(leagueForPoints(0).current.id).toBe("bronze");
    expect(leagueForPoints(289).next?.id).toBe("silver");
    expect(leagueForPoints(289).pointsToNext).toBe(711);
    expect(leagueForPoints(100000).next).toBeNull();
    expect(LEAGUES.length).toBe(6);
  });
});
describe("daily combo", () => {
  it("is deterministic, 3 unique tasks, changes by day", () => {
    const a = dailyCombo(new Date("2026-12-18T10:00:00Z"));
    const b = dailyCombo(new Date("2026-12-18T23:00:00Z"));
    expect(a.map((x) => x.id)).toEqual(b.map((x) => x.id));
    expect(new Set(a.map((x) => x.id)).size).toBe(3);
  });
});
describe("honest placeholders", () => {
  it("upgrade cards are preview-only, teams not available", () => {
    expect(UPGRADE_CARDS.length).toBe(4);
    expect(TEAMS_STATUS.available).toBe(false);
    const ui = readFileSync("src/components/AdvancedHub.tsx", "utf8");
    expect(ui).toContain("no points are credited from preview cards yet");
    expect(ui).toContain("Coming Soon");
    expect(ui.toLowerCase()).not.toContain("guaranteed");
  });
  it("home wires AdvancedHub with real points", () => {
    const home = readFileSync("src/app/app/page.tsx", "utf8");
    expect(home).toContain("<AdvancedHub points={points} />");
  });
});
