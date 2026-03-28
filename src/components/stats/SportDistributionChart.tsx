"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { Stats } from "@/lib/statsTypes";

const PIE_COLORS = ["#f97316", "#06b6d4", "#22c55e", "#eab308", "#8b5cf6", "#ec4899", "#3b82f6", "#ef4444"];

export default function SportDistributionChart({ stats }: { stats: Stats }) {
  if (Object.keys(stats.sportDistribution).length <= 1) return null;

  return (
    <div>
      <h2 className="text-lg font-semibold mb-3">Répartition par sport</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-gray-900 p-4">
          <p className="text-xs text-gray-400 mb-2 text-center">Par nombre</p>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={Object.entries(stats.sportDistribution).map(([sport, d]) => ({ name: sport, value: d.count }))}
                cx="50%" cy="50%" outerRadius={80} innerRadius={40} dataKey="value"
                label={(props) => `${props.name ?? ''} ${((props.percent ?? 0) * 100).toFixed(0)}%`} fontSize={11}>
                {Object.keys(stats.sportDistribution).map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="rounded-xl bg-gray-900 p-4">
          <p className="text-xs text-gray-400 mb-2 text-center">Par distance</p>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={Object.entries(stats.sportDistribution).map(([sport, d]) => ({ name: sport, value: Math.round(d.distance / 1000) }))}
                cx="50%" cy="50%" outerRadius={80} innerRadius={40} dataKey="value"
                label={({ name, value }) => `${name} ${value}km`} fontSize={11}>
                {Object.keys(stats.sportDistribution).map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
