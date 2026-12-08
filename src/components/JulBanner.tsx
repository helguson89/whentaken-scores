import Link from "next/link";
import { osloToday } from "@/lib/julechallenge";

export function JulBanner() {
  const today = osloToday();
  const monthDay = today.slice(5);
  if (monthDay < "11-28") return null;

  const day = parseInt(today.slice(8, 10), 10);
  const text =
    monthDay < "12-01"
      ? "Julechallengen starter 1. desember"
      : day <= 24
        ? `Luke ${day} er åpen — nå dagens mål!`
        : "Se resultatet fra julechallengen";

  return (
    <Link
      href="/jul"
      className="jul-hero flex items-center justify-between px-4 py-3"
    >
      <span className="font-semibold">🎄 Julechallenge · {text}</span>
      <span>→</span>
    </Link>
  );
}
