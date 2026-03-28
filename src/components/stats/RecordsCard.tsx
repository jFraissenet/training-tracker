"use client";

import { Stats, formatDistance, formatDuration } from "@/lib/statsTypes";

export default function RecordsCard({ stats, onActivityClick }: { stats: Stats; onActivityClick: (stravaId: string) => void }) {
  return (
    <div>
      <h2 className="text-lg font-semibold mb-3">Records personnels</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <RecordCard label="Plus longue distance" record={stats.records.longestDistance} formatValue={(v) => formatDistance(v)} onClick={onActivityClick} />
        <RecordCard label="Plus long temps" record={stats.records.longestTime} formatValue={(v) => formatDuration(v)} onClick={onActivityClick} />
        <RecordCard label="Plus de dénivelé" record={stats.records.mostElevation} formatValue={(v) => `${Math.round(v)} m`} onClick={onActivityClick} />
        <RecordCard label="Vitesse max" record={stats.records.fastestSpeed} formatValue={(v) => `${(v * 3.6).toFixed(1)} km/h`} onClick={onActivityClick} />
        <RecordCard label="FC moy. max" record={stats.records.highestAvgHr} formatValue={(v) => `${Math.round(v)} bpm`} onClick={onActivityClick} />
        <RecordCard label="Plus de calories" record={stats.records.mostCalories} formatValue={(v) => `${Math.round(v)} kcal`} onClick={onActivityClick} />
      </div>
    </div>
  );
}

function RecordCard({ label, record, formatValue, onClick }: {
  label: string;
  record: { name: string; date: string; stravaId: string; value: number } | null;
  formatValue: (v: number) => string;
  onClick: (stravaId: string) => void;
}) {
  if (!record) return null;
  return (
    <div onClick={() => onClick(record.stravaId)} className="rounded-xl bg-gray-900 p-3 cursor-pointer transition hover:bg-gray-800 hover:ring-1 hover:ring-orange-500/30">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-lg font-bold text-orange-400 mt-1">{formatValue(record.value)}</p>
      <p className="text-xs text-gray-400 truncate mt-1">{record.name}</p>
      <p className="text-xs text-gray-600">{record.date}</p>
    </div>
  );
}
