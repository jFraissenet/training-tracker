"use client";

import { useMemo, useState, useCallback } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";

interface StreamEntry {
  data: number[];
}

interface ElevationChartProps {
  streams: {
    distance?: StreamEntry;
    altitude?: StreamEntry;
    grade_smooth?: StreamEntry;
  };
}

interface DataPoint {
  distanceKm: number;
  altitude: number;
  grade: number;
  segmentGrade: number;
  distanceM: number;
}

// Calculate grade over a segment (default 100m)
function computeSegmentGrades(
  distances: number[],
  altitudes: number[],
  segmentLength: number = 100
): number[] {
  const grades: number[] = [];
  let segStart = 0;

  for (let i = 0; i < distances.length; i++) {
    // Find the start of the current segment
    while (segStart < i && distances[i] - distances[segStart] > segmentLength) {
      segStart++;
    }

    if (i === segStart || distances[i] === distances[segStart]) {
      grades.push(0);
    } else {
      const dDist = distances[i] - distances[segStart];
      const dAlt = altitudes[i] - altitudes[segStart];
      grades.push((dAlt / dDist) * 100);
    }
  }
  return grades;
}

// Color based on grade percentage
function gradeColor(grade: number): string {
  if (grade > 15) return "#dc2626";     // red - very steep
  if (grade > 10) return "#f97316";     // orange - steep
  if (grade > 5) return "#eab308";      // yellow - moderate
  if (grade > 2) return "#22c55e";      // green - gentle
  if (grade > -2) return "#6b7280";     // gray - flat
  if (grade > -5) return "#3b82f6";     // blue - gentle descent
  if (grade > -10) return "#8b5cf6";    // purple - steep descent
  return "#a855f7";                      // dark purple - very steep descent
}

function gradeLabel(grade: number): string {
  if (grade > 15) return "Très raide";
  if (grade > 10) return "Raide";
  if (grade > 5) return "Modéré";
  if (grade > 2) return "Léger";
  if (grade > -2) return "Plat";
  if (grade > -5) return "Descente légère";
  if (grade > -10) return "Descente";
  return "Descente raide";
}

export default function ElevationChart({ streams }: ElevationChartProps) {
  const [segmentLength, setSegmentLength] = useState(100);

  const data: DataPoint[] = useMemo(() => {
    if (!streams.distance?.data || !streams.altitude?.data) return [];

    const distances = streams.distance.data;
    const altitudes = streams.altitude.data;
    const rawGrades = streams.grade_smooth?.data ?? [];
    const segmentGrades = computeSegmentGrades(distances, altitudes, segmentLength);

    return distances.map((d, i) => ({
      distanceKm: Math.round((d / 1000) * 1000) / 1000,
      distanceM: d,
      altitude: Math.round(altitudes[i] * 10) / 10,
      grade: rawGrades[i] ?? 0,
      segmentGrade: Math.round(segmentGrades[i] * 10) / 10,
    }));
  }, [streams, segmentLength]);

  // Stats summary
  const stats = useMemo(() => {
    if (data.length === 0) return null;
    const altitudes = data.map((d) => d.altitude);
    const min = Math.min(...altitudes);
    const max = Math.max(...altitudes);

    let totalUp = 0;
    let totalDown = 0;
    for (let i = 1; i < altitudes.length; i++) {
      const diff = altitudes[i] - altitudes[i - 1];
      if (diff > 0) totalUp += diff;
      else totalDown += Math.abs(diff);
    }

    // Grade distribution
    const gradeRanges = [
      { label: "> 15%", min: 15, max: Infinity, color: "#dc2626", distance: 0 },
      { label: "10-15%", min: 10, max: 15, color: "#f97316", distance: 0 },
      { label: "5-10%", min: 5, max: 10, color: "#eab308", distance: 0 },
      { label: "2-5%", min: 2, max: 5, color: "#22c55e", distance: 0 },
      { label: "Plat", min: -2, max: 2, color: "#6b7280", distance: 0 },
      { label: "-2 à -5%", min: -5, max: -2, color: "#3b82f6", distance: 0 },
      { label: "-5 à -10%", min: -10, max: -5, color: "#8b5cf6", distance: 0 },
      { label: "< -10%", min: -Infinity, max: -10, color: "#a855f7", distance: 0 },
    ];

    for (let i = 1; i < data.length; i++) {
      const segDist = data[i].distanceM - data[i - 1].distanceM;
      const grade = data[i].segmentGrade;
      for (const range of gradeRanges) {
        if (grade >= range.min && grade < range.max) {
          range.distance += segDist;
          break;
        }
      }
    }

    const totalDist = data[data.length - 1].distanceM;

    return { min, max, totalUp, totalDown, gradeRanges, totalDist };
  }, [data]);

  const CustomTooltip = useCallback(
    ({ active, payload }: { active?: boolean; payload?: Array<{ payload: DataPoint }> }) => {
      if (!active || !payload?.[0]) return null;
      const d = payload[0].payload;
      return (
        <div className="rounded-lg bg-gray-900 border border-gray-700 px-3 py-2 text-xs shadow-xl">
          <p className="font-medium text-white">{d.altitude} m</p>
          <p className="text-gray-400">{d.distanceKm.toFixed(2)} km</p>
          <p style={{ color: gradeColor(d.segmentGrade) }}>
            {d.segmentGrade > 0 ? "+" : ""}{d.segmentGrade}% — {gradeLabel(d.segmentGrade)}
          </p>
        </div>
      );
    },
    []
  );

  if (data.length === 0) {
    return (
      <div className="rounded-xl bg-gray-900 p-6 text-center text-gray-500">
        Pas de données d&apos;altitude disponibles
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Profil d&apos;altitude</h3>
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <span>Segment :</span>
          {[50, 100, 200, 500].map((len) => (
            <button
              key={len}
              onClick={() => setSegmentLength(len)}
              className={`rounded px-2 py-1 transition ${
                segmentLength === len
                  ? "bg-orange-500 text-white"
                  : "bg-gray-800 hover:bg-gray-700"
              }`}
            >
              {len}m
            </button>
          ))}
        </div>
      </div>

      {/* Chart */}
      <div className="rounded-xl bg-gray-900 p-4">
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={data} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
            <defs>
              <linearGradient id="altGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis
              dataKey="distanceKm"
              stroke="#6b7280"
              fontSize={11}
              tickFormatter={(v: number) => `${v.toFixed(1)}`}
              label={{ value: "km", position: "insideBottomRight", offset: -5, fill: "#6b7280", fontSize: 11 }}
            />
            <YAxis
              stroke="#6b7280"
              fontSize={11}
              domain={["dataMin - 10", "dataMax + 10"]}
              tickFormatter={(v: number) => `${Math.round(v)}`}
              label={{ value: "m", position: "insideTopLeft", offset: -5, fill: "#6b7280", fontSize: 11 }}
            />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine y={stats?.min} stroke="#374151" strokeDasharray="3 3" />
            <Area
              type="monotone"
              dataKey="altitude"
              stroke="#f97316"
              strokeWidth={2}
              fill="url(#altGradient)"
              dot={false}
              activeDot={{ r: 4, fill: "#f97316" }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MiniStat label="Alt. min" value={`${Math.round(stats.min)} m`} />
          <MiniStat label="Alt. max" value={`${Math.round(stats.max)} m`} />
          <MiniStat label="D+ total" value={`${Math.round(stats.totalUp)} m`} color="text-green-400" />
          <MiniStat label="D- total" value={`${Math.round(stats.totalDown)} m`} color="text-blue-400" />
        </div>
      )}

      {/* Grade distribution */}
      {stats && (
        <div className="rounded-xl bg-gray-900 p-4">
          <h4 className="text-sm font-medium text-gray-400 mb-3">
            Répartition des pentes (segments de {segmentLength}m)
          </h4>
          <div className="space-y-2">
            {stats.gradeRanges
              .filter((r) => r.distance > 0)
              .map((range) => {
                const pct = (range.distance / stats.totalDist) * 100;
                return (
                  <div key={range.label} className="flex items-center gap-3 text-sm">
                    <span className="w-20 text-right text-gray-400">{range.label}</span>
                    <div className="flex-1 h-4 rounded-full bg-gray-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: range.color }}
                      />
                    </div>
                    <span className="w-24 text-xs text-gray-500">
                      {(range.distance / 1000).toFixed(2)} km ({pct.toFixed(1)}%)
                    </span>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}

function MiniStat({
  label,
  value,
  color = "text-white",
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <div className="rounded-lg bg-gray-900 p-3">
      <p className="text-xs text-gray-400">{label}</p>
      <p className={`text-lg font-semibold ${color}`}>{value}</p>
    </div>
  );
}
