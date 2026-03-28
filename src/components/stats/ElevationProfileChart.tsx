"use client";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ComposedChart, Line } from "recharts";
import { Stats, formatDistance } from "@/lib/statsTypes";

export default function ElevationProfileChart({ stats }: { stats: Stats }) {
  if (stats.elevationEvolution.length === 0) return null;

  return (
    <div>
      <h2 className="text-lg font-semibold mb-3">Profil d&apos;altitude</h2>

      {stats.monthlyElevation.length > 1 && (
        <div className="rounded-xl bg-gray-900 p-4 mb-4">
          <p className="text-xs text-gray-400 mb-2">Dénivelé positif par mois</p>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={stats.monthlyElevation}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="month" stroke="#6b7280" fontSize={10} tickFormatter={(v: string) => v.slice(5)} />
              <YAxis stroke="#6b7280" fontSize={11}
                label={{ value: "m D+", position: "insideTopLeft", offset: -5, fill: "#6b7280", fontSize: 11 }} />
              <Tooltip content={({ active, payload }) => {
                if (!active || !payload?.[0]) return null;
                const d = payload[0].payload as { month: string; elevation: number; count: number };
                return (
                  <div className="rounded-lg bg-gray-900 border border-gray-700 px-3 py-2 text-xs shadow-xl">
                    <p className="text-white font-medium">{d.month}</p>
                    <p className="text-green-400">{d.elevation} m D+</p>
                    <p className="text-gray-400">{d.count} activité{d.count > 1 ? "s" : ""}</p>
                  </div>
                );
              }} />
              <Bar dataKey="elevation" fill="#22c55e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="rounded-xl bg-gray-900 p-4">
        <p className="text-xs text-gray-400 mb-2">Dénivelé par activité et D+/km</p>
        <ResponsiveContainer width="100%" height={250}>
          <ComposedChart data={stats.elevationEvolution}>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis dataKey="date" stroke="#6b7280" fontSize={10} tickFormatter={(v: string) => v.slice(5)} />
            <YAxis yAxisId="elev" orientation="left" stroke="#22c55e" fontSize={11}
              label={{ value: "m D+", position: "insideTopLeft", offset: -5, fill: "#22c55e", fontSize: 11 }} />
            <YAxis yAxisId="ratio" orientation="right" stroke="#8b5cf6" fontSize={11}
              label={{ value: "m/km", position: "insideTopRight", offset: -5, fill: "#8b5cf6", fontSize: 11 }} />
            <Tooltip content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null;
              const d = payload[0].payload as { name: string; date: string; elevation: number; distance: number; elevationPerKm: number };
              return (
                <div className="rounded-lg bg-gray-900 border border-gray-700 px-3 py-2 text-xs shadow-xl">
                  <p className="text-white font-medium">{d.name}</p>
                  <p className="text-gray-400">{d.date}</p>
                  <p className="text-green-400">{d.elevation} m D+</p>
                  <p className="text-purple-400">{d.elevationPerKm} m/km</p>
                  <p className="text-gray-500">{formatDistance(d.distance)}</p>
                </div>
              );
            }} />
            <Bar yAxisId="elev" dataKey="elevation" fill="#22c55e" fillOpacity={0.6} radius={[4, 4, 0, 0]} />
            <Line yAxisId="ratio" type="monotone" dataKey="elevationPerKm" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3, fill: "#8b5cf6" }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
