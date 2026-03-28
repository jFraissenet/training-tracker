"use client";

import { useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Stats, formatDistance, formatDuration } from "@/lib/statsTypes";

type Period = "weekly" | "monthly";
type Metric = "distance" | "time" | "elevation" | "count";

const PERIOD_LABELS: Record<Period, string> = { weekly: "Semaine", monthly: "Mois" };
const METRIC_CONFIG: Record<Metric, { label: string; color: string; unit: string; format: (v: number) => string; yFormat: (v: number) => string }> = {
  distance: { label: "Distance", color: "#f97316", unit: "km", format: (v) => formatDistance(v), yFormat: (v) => `${(v / 1000).toFixed(0)}` },
  time: { label: "Temps", color: "#06b6d4", unit: "h", format: (v) => formatDuration(v), yFormat: (v) => `${(v / 3600).toFixed(1)}` },
  elevation: { label: "Dénivelé", color: "#22c55e", unit: "m", format: (v) => `${Math.round(v)} m`, yFormat: (v) => `${Math.round(v)}` },
  count: { label: "Activités", color: "#8b5cf6", unit: "", format: (v) => `${v}`, yFormat: (v) => `${v}` },
};

export default function VolumeChart({ stats }: { stats: Stats }) {
  const [period, setPeriod] = useState<Period>("monthly");
  const [metric, setMetric] = useState<Metric>("distance");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any[] = period === "monthly" ? stats.monthly : stats.weekly;
  const dateKey = period === "monthly" ? "month" : "week";
  const config = METRIC_CONFIG[metric];

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-semibold">Volume</h2>
        <div className="flex gap-4">
          {/* Metric selector */}
          <div className="flex gap-1">
            {(Object.keys(METRIC_CONFIG) as Metric[]).map((m) => (
              <button key={m} onClick={() => setMetric(m)}
                className={`rounded px-2.5 py-1 text-xs transition ${metric === m ? "bg-orange-500 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>
                {METRIC_CONFIG[m].label}
              </button>
            ))}
          </div>
          {/* Period selector */}
          <div className="flex gap-1">
            {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
              <button key={p} onClick={() => setPeriod(p)}
                className={`rounded px-2.5 py-1 text-xs transition ${period === p ? "bg-orange-500 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>
                {PERIOD_LABELS[p]}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="rounded-xl bg-gray-900 p-4">
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis dataKey={dateKey} stroke="#6b7280" fontSize={10}
              tickFormatter={(v: string) => v.slice(5)} />
            <YAxis stroke="#6b7280" fontSize={11}
              tickFormatter={config.yFormat}
              label={{ value: config.unit, position: "insideTopLeft", offset: -5, fill: "#6b7280", fontSize: 11 }} />
            <Tooltip content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null;
              const d = payload[0].payload;
              return (
                <div className="rounded-lg bg-gray-900 border border-gray-700 px-3 py-2 text-xs shadow-xl">
                  <p className="text-white font-medium">{d[dateKey]}</p>
                  <p className="text-orange-400">{formatDistance(d.distance)}</p>
                  <p className="text-cyan-400">{formatDuration(d.time)}</p>
                  <p className="text-green-400">{Math.round(d.elevation)} m D+</p>
                  <p className="text-gray-400">{d.count} activité{d.count > 1 ? "s" : ""}</p>
                </div>
              );
            }} />
            <Bar dataKey={metric} fill={config.color} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
