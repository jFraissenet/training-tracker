"use client";

import { BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Stats, speedToPace, bucketColor } from "@/lib/statsTypes";

export default function GradeSpeedChart({ stats }: { stats: Stats }) {
  if (stats.gradeSpeedAgg.length === 0) return null;

  return (
    <div>
      <h2 className="text-lg font-semibold mb-3">Vitesse moyenne par pente (toutes activités)</h2>
      <div className="rounded-xl bg-gray-900 p-4">
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={stats.gradeSpeedAgg}>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis dataKey="gradePercent" stroke="#6b7280" fontSize={10} tickFormatter={(v: number) => `${v}%`} />
            <YAxis stroke="#6b7280" fontSize={11}
              label={{ value: "km/h", position: "insideTopLeft", offset: -5, fill: "#6b7280", fontSize: 11 }} />
            <Tooltip content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null;
              const d = payload[0].payload;
              return (
                <div className="rounded-lg bg-gray-900 border border-gray-700 px-3 py-2 text-xs shadow-xl">
                  <p className="text-white font-medium">Pente {d.gradePercent}%</p>
                  <p className="text-blue-400">Min: {d.minSpeed} km/h ({speedToPace(d.minSpeed)} /km)</p>
                  <p className="text-cyan-400">Moy: {d.avgSpeed} km/h ({speedToPace(d.avgSpeed)} /km)</p>
                  <p className="text-green-400">Max: {d.maxSpeed} km/h ({speedToPace(d.maxSpeed)} /km)</p>
                  <p className="text-gray-500">{d.activityCount} activité{d.activityCount > 1 ? "s" : ""}</p>
                </div>
              );
            }} />
            <Bar dataKey="avgSpeed" radius={[4, 4, 0, 0]}>
              {stats.gradeSpeedAgg.map((d, i) => (
                <Cell key={i} fill={bucketColor(d.gradePercent)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
