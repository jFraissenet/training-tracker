"use client";

import { ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Stats } from "@/lib/statsTypes";

export default function HrEvolutionChart({ stats }: { stats: Stats }) {
  if (stats.hrEvolution.length === 0) return null;

  return (
    <div>
      <h2 className="text-lg font-semibold mb-3">Evolution de la fréquence cardiaque</h2>
      <div className="rounded-xl bg-gray-900 p-4">
        <ResponsiveContainer width="100%" height={250}>
          <ComposedChart data={stats.hrEvolution}>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis dataKey="date" stroke="#6b7280" fontSize={10} tickFormatter={(v: string) => v.slice(5)} />
            <YAxis stroke="#6b7280" fontSize={11} domain={["dataMin - 10", "dataMax + 10"]}
              label={{ value: "bpm", position: "insideTopLeft", offset: -5, fill: "#6b7280", fontSize: 11 }} />
            <Tooltip content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null;
              const d = payload[0].payload;
              return (
                <div className="rounded-lg bg-gray-900 border border-gray-700 px-3 py-2 text-xs shadow-xl">
                  <p className="text-white font-medium">{d.name}</p>
                  <p className="text-gray-400">{d.date}</p>
                  <p className="text-red-400">Moy: {d.avgHr} bpm</p>
                  {d.maxHr && <p className="text-red-600">Max: {d.maxHr} bpm</p>}
                </div>
              );
            }} />
            <Area type="monotone" dataKey="maxHr" fill="#ef444420" stroke="#ef4444" strokeWidth={1} dot={false} />
            <Line type="monotone" dataKey="avgHr" stroke="#f87171" strokeWidth={2} dot={{ r: 3, fill: "#f87171" }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
