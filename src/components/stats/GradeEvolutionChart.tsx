"use client";

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Stats, speedToPace } from "@/lib/statsTypes";

export default function GradeEvolutionChart({ stats }: { stats: Stats }) {
  if (stats.gradeEvolution.length === 0) return null;

  return (
    <div>
      <h2 className="text-lg font-semibold mb-3">Evolution vitesse par pente dans le temps</h2>
      <div className="rounded-xl bg-gray-900 p-4">
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={stats.gradeEvolution}>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis dataKey="date" stroke="#6b7280" fontSize={10} tickFormatter={(v: string) => v.slice(5)} />
            <YAxis stroke="#6b7280" fontSize={11}
              label={{ value: "km/h", position: "insideTopLeft", offset: -5, fill: "#6b7280", fontSize: 11 }} />
            <Tooltip content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null;
              const d = payload[0].payload;
              return (
                <div className="rounded-lg bg-gray-900 border border-gray-700 px-3 py-2 text-xs shadow-xl">
                  <p className="text-white font-medium">{d.activityName}</p>
                  <p className="text-gray-400">{d.date}</p>
                  <p className="text-cyan-400">Pente {d.gradePercent}% : {d.avgSpeed} km/h</p>
                  <p className="text-orange-400">{speedToPace(d.avgSpeed)} /km</p>
                </div>
              );
            }} />
            <Legend />
            {[-5, 0, 5, 10].map((grade, i) => {
              const colors = ["#3b82f6", "#6b7280", "#eab308", "#ef4444"];
              const filtered = stats.gradeEvolution.filter((d) => d.gradePercent === grade);
              if (filtered.length === 0) return null;
              return (
                <Line key={grade} data={filtered} type="monotone" dataKey="avgSpeed" name={`${grade}%`}
                  stroke={colors[i]} strokeWidth={2} dot={{ r: 3 }} connectNulls />
              );
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
