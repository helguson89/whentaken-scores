import { describe, it, expect } from "vitest";
import { computeChallenge, osloToday, type ChallengeRow } from "./julechallenge";
import type { ParsedRound } from "./parseShare";

function round(overrides: Partial<ParsedRound> = {}): ParsedRound {
  return {
    round: 1,
    distanceText: "100 km",
    distanceMeters: 100_000,
    yearDiff: 5,
    medal: null,
    score: 100,
    maxScore: 200,
    ...overrides,
  };
}

function row(
  player: string,
  day: number,
  total: number,
  rounds: ParsedRound[] = [round()]
): ChallengeRow {
  return {
    player_name: player,
    puzzle_number: 900 + day,
    puzzle_date: `2026-12-${String(day).padStart(2, "0")}`,
    total_score: total,
    total_max: 1000,
    rounds,
  };
}

describe("computeChallenge", () => {
  it("reports the phase and today's door", () => {
    expect(computeChallenge([], 2026, "2026-11-30").phase).toBe("before");
    const during = computeChallenge([], 2026, "2026-12-08");
    expect(during.phase).toBe("during");
    expect(during.todayDay).toBe(8);
    expect(during.openedCount).toBe(8);
    const after = computeChallenge([], 2026, "2026-12-26");
    expect(after.phase).toBe("after");
    expect(after.todayDay).toBeNull();
    expect(after.openedCount).toBe(24);
  });

  it("gives participation + podium points, sharing rank on ties", () => {
    // Day 1 goal: score >= 600.
    const rows = [
      row("Anna", 1, 800), // rank 1: 1 + 3 + 1 (goal)
      row("Ben", 1, 800), // rank 1 (tie): 1 + 3 + 1
      row("Cato", 1, 700), // rank 3: 1 + 1 + 1
      row("Dina", 1, 500), // rank 4: 1 + 0 + 0
    ];
    const { standings, days } = computeChallenge(rows, 2026, "2026-12-01");
    const points = Object.fromEntries(standings.map((s) => [s.player, s.points]));
    expect(points).toEqual({ Anna: 5, Ben: 5, Cato: 3, Dina: 1 });
    expect(days[0].winners.sort()).toEqual(["Anna", "Ben"]);
  });

  it("keeps a player's best score if several rows exist for one day", () => {
    const rows = [row("Anna", 1, 500), row("Anna", 1, 900)];
    const { days } = computeChallenge(rows, 2026, "2026-12-01");
    expect(days[0].entries).toHaveLength(1);
    expect(days[0].entries[0].score).toBe(900);
  });

  it("ignores days that are not opened yet and rows outside the calendar", () => {
    const rows = [row("Anna", 1, 800), row("Anna", 5, 900)];
    rows.push({ ...row("Anna", 1, 999), puzzle_date: "2026-11-30" });
    const { standings } = computeChallenge(rows, 2026, "2026-12-03");
    expect(standings).toHaveLength(1);
    expect(standings[0].daysPlayed).toBe(1);
    expect(standings[0].totalScore).toBe(800);
  });

  it("checks the daily goals", () => {
    // Day 2 goal: at least 1 gold medal.
    const withGold = [round({ medal: "gold" })];
    const without = [round({ medal: "silver" })];
    const { days } = computeChallenge(
      [row("Anna", 2, 600, withGold), row("Ben", 2, 600, without)],
      2026,
      "2026-12-02"
    );
    const byPlayer = Object.fromEntries(days[1].entries.map((e) => [e.player, e.goalDone]));
    expect(byPlayer).toEqual({ Anna: true, Ben: false });
  });

  it("awards badges for streaks, daily play and a 900+ day", () => {
    const rows = [1, 2, 3, 4, 5].map((d) => row("Anna", d, d === 3 ? 950 : 650));
    rows.push(row("Ben", 1, 650), row("Ben", 3, 650));
    const { standings } = computeChallenge(rows, 2026, "2026-12-05");
    const anna = standings.find((s) => s.player === "Anna")!;
    const ben = standings.find((s) => s.player === "Ben")!;
    const emojis = anna.badges.map((b) => b.emoji);
    expect(emojis).toEqual(expect.arrayContaining(["🎅", "🔥", "⭐"]));
    expect(anna.longestStreak).toBe(5);
    expect(ben.badges.map((b) => b.emoji)).not.toContain("🎅");
    expect(ben.longestStreak).toBe(1);
  });

  it("sorts standings by points, then total score", () => {
    const rows = [row("Anna", 1, 650), row("Ben", 1, 650)];
    rows.push(row("Anna", 2, 650), row("Ben", 2, 900));
    const { standings } = computeChallenge(rows, 2026, "2026-12-02");
    expect(standings[0].player).toBe("Ben");
  });
});

describe("osloToday", () => {
  it("returns an ISO date in Oslo time", () => {
    expect(osloToday(new Date("2026-12-08T23:30:00Z"))).toBe("2026-12-09");
    expect(osloToday(new Date("2026-12-08T10:00:00Z"))).toBe("2026-12-08");
  });
});
