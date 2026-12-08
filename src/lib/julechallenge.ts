import type { ParsedRound } from "./parseShare";

export type ChallengeRow = {
  player_name: string;
  puzzle_number: number;
  puzzle_date: string;
  total_score: number;
  total_max: number;
  rounds: ParsedRound[];
};

type Goal = { text: string; check: (row: ChallengeRow) => boolean };

const score = (min: number): Goal => ({
  text: `Score minst ${min} poeng`,
  check: (r) => r.total_score >= min,
});

const gold = (min: number): Goal => ({
  text: `Minst ${min} gullmedalje${min > 1 ? "r" : ""} 🥇`,
  check: (r) => (r.rounds ?? []).filter((x) => x.medal === "gold").length >= min,
});

const medals = (min: number): Goal => ({
  text: min >= 5 ? "Medalje i alle fem runder" : `Medalje i minst ${min} runder`,
  check: (r) => (r.rounds ?? []).filter((x) => x.medal !== null).length >= min,
});

const yearsMax = (max: number): Goal => ({
  text: `Maks ${max} års avvik i hver runde`,
  check: (r) => (r.rounds ?? []).length > 0 && r.rounds.every((x) => x.yearDiff <= max),
});

const closeCall = (km: number): Goal => ({
  text: `Treff innen ${km} km i minst én runde 📍`,
  check: (r) =>
    (r.rounds ?? []).some(
      (x) => x.distanceMeters !== null && x.distanceMeters <= km * 1000
    ),
});

// Index 0 = luke 1. Gets gradually harder; luke 24 is the "julegave".
export const DAILY_GOALS: Goal[] = [
  score(600),
  gold(1),
  score(700),
  medals(3),
  yearsMax(10),
  score(750),
  closeCall(50),
  gold(2),
  score(800),
  medals(4),
  yearsMax(8),
  score(825),
  closeCall(10),
  gold(3),
  score(850),
  medals(5),
  yearsMax(6),
  score(875),
  closeCall(5),
  gold(3),
  score(900),
  yearsMax(5),
  gold(4),
  score(920),
];

export const DOORS = DAILY_GOALS.length;

export type Badge = { emoji: string; label: string };

export type DayEntry = {
  player: string;
  score: number;
  max: number;
  rank: number;
  goalDone: boolean;
  puzzleNumber: number;
};

export type DayResult = {
  day: number;
  date: string;
  goalText: string;
  opened: boolean;
  isToday: boolean;
  entries: DayEntry[];
  winners: string[];
};

export type Standing = {
  player: string;
  points: number;
  daysPlayed: number;
  goalsDone: number;
  wins: number;
  totalScore: number;
  bestScore: number;
  longestStreak: number;
  badges: Badge[];
};

export type ChallengeResult = {
  year: number;
  phase: "before" | "during" | "after";
  todayDay: number | null;
  openedCount: number;
  days: DayResult[];
  standings: Standing[];
};

const PODIUM_POINTS = [3, 2, 1];

export function osloToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Oslo" }).format(now);
}

function dayDate(year: number, day: number): string {
  return `${year}-12-${String(day).padStart(2, "0")}`;
}

export function computeChallenge(
  rows: ChallengeRow[],
  year: number,
  today: string
): ChallengeResult {
  const first = dayDate(year, 1);
  const last = dayDate(year, DOORS);
  const phase = today < first ? "before" : today > last ? "after" : "during";
  const todayDay = phase === "during" ? parseInt(today.slice(8, 10), 10) : null;

  const days: DayResult[] = [];
  const stats = new Map<string, Standing & { played: Set<number> }>();

  for (let day = 1; day <= DOORS; day++) {
    const date = dayDate(year, day);
    const goal = DAILY_GOALS[day - 1];
    const opened = date <= today;

    const bestPerPlayer = new Map<string, ChallengeRow>();
    for (const row of rows) {
      if (row.puzzle_date !== date) continue;
      const existing = bestPerPlayer.get(row.player_name);
      if (!existing || row.total_score > existing.total_score) {
        bestPerPlayer.set(row.player_name, row);
      }
    }

    const sorted = [...bestPerPlayer.values()].sort(
      (a, b) => b.total_score - a.total_score || a.player_name.localeCompare(b.player_name)
    );

    const entries: DayEntry[] = sorted.map((row) => ({
      player: row.player_name,
      score: row.total_score,
      max: row.total_max,
      rank: 1 + sorted.filter((o) => o.total_score > row.total_score).length,
      goalDone: goal.check(row),
      puzzleNumber: row.puzzle_number,
    }));

    days.push({
      day,
      date,
      goalText: goal.text,
      opened,
      isToday: day === todayDay,
      entries,
      winners: entries.filter((e) => e.rank === 1).map((e) => e.player),
    });

    if (!opened) continue;

    for (const entry of entries) {
      const s = stats.get(entry.player) ?? {
        player: entry.player,
        points: 0,
        daysPlayed: 0,
        goalsDone: 0,
        wins: 0,
        totalScore: 0,
        bestScore: 0,
        longestStreak: 0,
        badges: [],
        played: new Set<number>(),
      };
      s.points += 1 + (PODIUM_POINTS[entry.rank - 1] ?? 0) + (entry.goalDone ? 1 : 0);
      s.daysPlayed += 1;
      s.goalsDone += entry.goalDone ? 1 : 0;
      s.wins += entry.rank === 1 ? 1 : 0;
      s.totalScore += entry.score;
      s.bestScore = Math.max(s.bestScore, entry.score);
      s.played.add(day);
      stats.set(entry.player, s);
    }
  }

  const openedCount = days.filter((d) => d.opened).length;

  const standings: Standing[] = [...stats.values()].map(({ played, ...s }) => {
    let streak = 0;
    let longest = 0;
    for (let day = 1; day <= openedCount; day++) {
      streak = played.has(day) ? streak + 1 : 0;
      longest = Math.max(longest, streak);
    }

    const badges: Badge[] = [];
    if (openedCount >= 3 && s.daysPlayed === openedCount) {
      badges.push({ emoji: "🎅", label: "Julenisse – spilt hver dag" });
    }
    if (longest >= 5) badges.push({ emoji: "🔥", label: `${longest} dager på rad` });
    if (days.some((d) => d.opened && d.entries.some((e) => e.player === s.player && e.score / e.max >= 0.9))) {
      badges.push({ emoji: "⭐", label: "Stjerne – 900+ på én dag" });
    }
    if (s.goalsDone >= 5) badges.push({ emoji: "🎁", label: "Målbevisst – 5 mål nådd" });
    if (s.wins >= 3) badges.push({ emoji: "👑", label: "Dagens konge – 3 seire" });

    return { ...s, longestStreak: longest, badges };
  });

  standings.sort(
    (a, b) =>
      b.points - a.points ||
      b.totalScore - a.totalScore ||
      a.player.localeCompare(b.player)
  );

  return { year, phase, todayDay, openedCount, days, standings };
}
