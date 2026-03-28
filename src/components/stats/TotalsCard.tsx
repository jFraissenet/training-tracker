"use client";

import { Stats, formatDistance, formatDuration } from "@/lib/statsTypes";

export default function TotalsCard({ stats }: { stats: Stats }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
      <BigStat label="Activités" value={String(stats.totals.count)} />
      <BigStat label="Distance" value={formatDistance(stats.totals.distance)} />
      <BigStat label="Temps" value={formatDuration(stats.totals.movingTime)} />
      <BigStat label="Dénivelé" value={`${Math.round(stats.totals.elevation)} m`} />
      <BigStat label="Calories" value={`${Math.round(stats.totals.calories)}`} />
    </div>
  );
}

function BigStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-gray-900 p-5 text-center">
      <p className="text-xs text-gray-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-orange-400">{value}</p>
    </div>
  );
}
