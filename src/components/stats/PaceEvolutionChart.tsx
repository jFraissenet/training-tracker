"use client";

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Stats, formatDistance, speedToPace } from "@/lib/statsTypes";

export default function PaceEvolutionChart({ stats }: { stats: Stats }) {
  if (stats.paceEvolution.length === 0) return null;

  return (
    <div>
      <h2 className="text-lg font-semibold mb-3">Evolution de la vitesse</h2>
      <div className="rounded-xl bg-gray-900 p-4">
        <ResponsiveContainer width="100%" height={250}>
          <LineChart data={stats.paceEvolution}>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis dataKey="date" stroke="#6b7280" fontSize={10} tickFormatter={(v: string) => v.slice(5)} />
            <YAxis stroke="#6b7280" fontSize={11} tickFormatter={(v: number) => `${v.toFixed(1)}`}
              label={{ value: "km/h", position: "insideTopLeft", offset: -5, fill: "#6b7280", fontSize: 11 }} />
            <Tooltip content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null;
              const d = payload[0].payload;
              return (
                <div className="rounded-lg bg-gray-900 border border-gray-700 px-3 py-2 text-xs shadow-xl">
                  <p className="text-white font-medium">{d.name}</p>
                  <p className="text-gray-400">{d.date}</p>
                  <p className="text-cyan-400">{d.avgSpeedKmh} km/h</p>
                  <p className="text-orange-400">{speedToPace(d.avgSpeedKmh)} /km</p>
                  <p className="text-gray-500">{formatDistance(d.distance)}</p>
                </div>
              );
            }} />
            <Line type="monotone" dataKey="avgSpeedKmh" stroke="#06b6d4" strokeWidth={2} dot={{ r: 3, fill: "#06b6d4" }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
