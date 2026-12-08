import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import {
  computeChallenge,
  osloToday,
  type ChallengeRow,
  type DayResult,
} from "@/lib/julechallenge";

export const dynamic = "force-dynamic";

function doorClasses(day: DayResult): string {
  if (!day.opened) return "bg-peach-dark text-ink-light";
  if (day.isToday) return "bg-sun text-ink ring-2 ring-sun-dark";
  if (day.entries.length > 0) return "bg-coral text-white";
  return "bg-peach text-ink-light";
}

function Door({ day }: { day: DayResult }) {
  const className = `flex aspect-square flex-col items-center justify-center rounded-2xl text-center ${doorClasses(day)}`;
  const content = (
    <>
      <span className="text-lg font-bold leading-none">{day.day}</span>
      <span className="mt-1 text-xs leading-none">
        {!day.opened ? "🔒" : day.entries.length > 0 ? "🎁" : "–"}
      </span>
    </>
  );

  if (day.opened && day.entries.length > 0) {
    return (
      <Link
        href={`/history/${day.entries[0].puzzleNumber}`}
        className={className}
        aria-label={`Luke ${day.day}, se resultatene`}
      >
        {content}
      </Link>
    );
  }
  return (
    <div className={className} aria-label={`Luke ${day.day}`}>
      {content}
    </div>
  );
}

export default async function JulPage() {
  const today = osloToday();
  const year = parseInt(today.slice(0, 4), 10);

  const { data } = await supabase
    .from("scores")
    .select("player_name, puzzle_number, puzzle_date, total_score, total_max, rounds")
    .gte("puzzle_date", `${year}-12-01`)
    .lte("puzzle_date", `${year}-12-24`);

  const result = computeChallenge((data ?? []) as ChallengeRow[], year, today);
  const todayDoor = result.days.find((d) => d.isToday);
  const playedDays = result.days.filter((d) => d.opened && d.entries.length > 0);
  const leader = result.standings[0];

  return (
    <main className="mx-auto max-w-md space-y-4 p-4">
      <div className="jul-hero space-y-1 p-5">
        <h1 className="text-2xl font-bold">🎄 Julechallenge {year}</h1>
        {result.phase === "before" && (
          <p className="text-sm text-white/90">
            24 luker, 24 mål. Starter 1. desember — varm opp med dagens WhenTaken!
          </p>
        )}
        {result.phase === "during" && (
          <p className="text-sm text-white/90">
            Luke {result.todayDay} av 24. Spill hver dag, nå dagens mål og samle
            poeng frem til julaften.
          </p>
        )}
        {result.phase === "after" && (
          <p className="text-sm text-white/90">
            {leader
              ? `Ferdig! Julens mester er ${leader.player} med ${leader.points} poeng 🏆`
              : "Julechallengen er ferdig for i år."}
          </p>
        )}
      </div>

      {todayDoor && (
        <div className="card space-y-2 p-4">
          <h2 className="font-semibold text-ink">🎯 Dagens mål — luke {todayDoor.day}</h2>
          <p className="text-lg font-semibold text-coral-dark">{todayDoor.goalText}</p>
          <p className="text-sm text-ink-light">
            {todayDoor.entries.length === 0
              ? "Ingen har lagt inn resultat ennå i dag."
              : `Nådd av: ${
                  todayDoor.entries.filter((e) => e.goalDone).map((e) => e.player).join(", ") ||
                  "ingen ennå"
                }`}
          </p>
          <Link
            href="/add"
            className="inline-block rounded-full bg-coral px-5 py-2 text-sm font-semibold text-white shadow-sm"
          >
            Legg til resultat
          </Link>
        </div>
      )}

      <div className="card space-y-3 p-4">
        <h2 className="font-semibold text-ink">🎁 Julekalender</h2>
        <div className="grid grid-cols-4 gap-2">
          {result.days.map((day) => (
            <Door key={day.day} day={day} />
          ))}
        </div>
      </div>

      <div className="card space-y-2 p-4">
        <h2 className="font-semibold text-ink">🏆 Stillingen</h2>
        {result.standings.length === 0 ? (
          <p className="text-sm text-ink-light">
            Ingen poeng ennå. Vær den første til å åpne en luke!
          </p>
        ) : (
          <div className="space-y-2">
            {result.standings.map((s, i) => (
              <div key={s.player} className="rounded-xl bg-peach px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">
                    {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`}{" "}
                    {s.player}
                  </p>
                  <p className="font-bold text-coral-dark">{s.points} p</p>
                </div>
                <p className="text-sm text-ink-light">
                  {s.daysPlayed} dager · {s.goalsDone} mål · {s.wins} seire · best {s.bestScore}
                </p>
                {s.badges.length > 0 && (
                  <p className="mt-1 flex flex-wrap gap-1 text-sm">
                    {s.badges.map((b) => (
                      <span
                        key={b.emoji}
                        title={b.label}
                        className="rounded-full bg-cream px-2 py-0.5"
                      >
                        {b.emoji} {b.label}
                      </span>
                    ))}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
        <p className="pt-1 text-xs text-ink-light">
          Poeng per dag: 1 for å spille + 3/2/1 for pallplass + 1 for å nå dagens mål.
        </p>
      </div>

      {playedDays.length > 0 && (
        <div className="card space-y-2 p-4">
          <h2 className="font-semibold text-ink">📅 Dag for dag</h2>
          <ul className="space-y-2">
            {[...playedDays].reverse().map((day) => {
              const done = day.entries.filter((e) => e.goalDone).map((e) => e.player);
              const top = day.entries[0];
              return (
                <li key={day.day} className="rounded-xl bg-peach px-3 py-2 text-sm">
                  <p className="font-semibold">
                    Luke {day.day} · 🏅 {day.winners.join(" & ")} ({top.score}/{top.max})
                  </p>
                  <p className="text-ink-light">
                    🎯 {day.goalText}: {done.length > 0 ? done.join(", ") : "ingen"}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </main>
  );
}
