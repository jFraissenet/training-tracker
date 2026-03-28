"use client";

import { useMemo } from "react";
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Bar,
  BarChart,
  Cell,
  ReferenceLine,
  ErrorBar,
} from "recharts";

interface StreamEntry {
  data: number[];
}

interface SpeedElevationChartProps {
  streams: {
    distance?: StreamEntry;
    altitude?: StreamEntry;
    velocity_smooth?: StreamEntry;
    grade_smooth?: StreamEntry;
  };
  sportType?: string;
}

interface DataPoint {
  distanceKm: number;
  altitude: number;
  speed: number;
  pace: number;
  grade: number;
}

interface GradeBucket {
  label: string;
  gradeValue: number;
  min: number;
  max: number;
  color: string;
  speeds: number[];
  avgSpeed: number;
  minSpeed: number;
  maxSpeed: number;
  avgPace: string;
  minPace: string;
  maxPace: string;
  errorDown: number;
  errorUp: number;
}

function speedToPace(kmh: number): string {
  if (kmh <= 0) return "-";
  const minPerKm = 60 / kmh;
  const mins = Math.floor(minPerKm);
  const secs = Math.round((minPerKm - mins) * 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function gradeColor(grade: number): string {
  if (grade > 15) return "#dc2626";
  if (grade > 10) return "#f97316";
  if (grade > 5) return "#eab308";
  if (grade > 2) return "#22c55e";
  if (grade > -2) return "#6b7280";
  if (grade > -5) return "#3b82f6";
  if (grade > -10) return "#8b5cf6";
  return "#a855f7";
}

function bucketColor(grade: number): string {
  // Smooth gradient from purple (descent) through gray (flat) to red (climb)
  if (grade <= -15) return "#a855f7";
  if (grade <= -10) return "#8b5cf6";
  if (grade <= -5) return "#3b82f6";
  if (grade <= -2) return "#60a5fa";
  if (grade <= 2) return "#6b7280";
  if (grade <= 5) return "#22c55e";
  if (grade <= 8) return "#84cc16";
  if (grade <= 10) return "#eab308";
  if (grade <= 13) return "#f97316";
  if (grade <= 15) return "#ef4444";
  return "#dc2626";
}

export default function SpeedElevationChart({ streams, sportType }: SpeedElevationChartProps) {
  const isRunning = sportType?.includes("Run") || sportType?.includes("Hike") || sportType?.includes("Walk");

  const data: DataPoint[] = useMemo(() => {
    if (!streams.distance?.data || !streams.altitude?.data || !streams.velocity_smooth?.data) return [];

    const distances = streams.distance.data;
    const altitudes = streams.altitude.data;
    const velocities = streams.velocity_smooth.data;
    const grades = streams.grade_smooth?.data ?? [];

    return distances.map((d, i) => ({
      distanceKm: Math.round((d / 1000) * 1000) / 1000,
      altitude: Math.round(altitudes[i] * 10) / 10,
      speed: Math.round(velocities[i] * 3.6 * 10) / 10,
      pace: velocities[i] > 0 ? 60 / (velocities[i] * 3.6) : 0,
      grade: Math.round((grades[i] ?? 0) * 10) / 10,
    }));
  }, [streams]);

  // 1% grade buckets
  const gradeBuckets: GradeBucket[] = useMemo(() => {
    if (data.length === 0) return [];

    // Find min/max grade to determine range
    const allGrades = data.map((d) => Math.round(d.grade));
    const minGrade = Math.max(Math.min(...allGrades), -20);
    const maxGrade = Math.min(Math.max(...allGrades), 25);

    // Create 1% buckets
    const buckets: GradeBucket[] = [];
    for (let g = minGrade; g <= maxGrade; g++) {
      buckets.push({
        label: `${g}%`,
        gradeValue: g,
        min: g,
        max: g + 1,
        color: bucketColor(g),
        speeds: [],
        avgSpeed: 0,
        minSpeed: 0,
        maxSpeed: 0,
        avgPace: "",
        minPace: "",
        maxPace: "",
        errorDown: 0,
        errorUp: 0,
      });
    }

    // Fill buckets
    for (const point of data) {
      if (point.speed <= 0.5) continue; // Skip stopped points
      const g = Math.round(point.grade);
      const bucket = buckets.find((b) => b.gradeValue === g);
      if (bucket) bucket.speeds.push(point.speed);
    }

    // Compute stats and filter empty
    return buckets
      .filter((b) => b.speeds.length >= 3) // Need at least 3 points for meaningful stats
      .map((b) => {
        const sorted = [...b.speeds].sort((a, c) => a - c);
        // Remove top/bottom 5% outliers for cleaner stats
        const trimStart = Math.floor(sorted.length * 0.05);
        const trimEnd = Math.max(trimStart + 1, sorted.length - Math.floor(sorted.length * 0.05));
        const trimmed = sorted.slice(trimStart, trimEnd);

        const avg = trimmed.reduce((a, c) => a + c, 0) / trimmed.length;
        const min = trimmed[0];
        const max = trimmed[trimmed.length - 1];

        return {
          ...b,
          avgSpeed: Math.round(avg * 10) / 10,
          minSpeed: Math.round(min * 10) / 10,
          maxSpeed: Math.round(max * 10) / 10,
          avgPace: speedToPace(avg),
          minPace: speedToPace(min),
          maxPace: speedToPace(max),
          errorDown: Math.round((avg - min) * 10) / 10,
          errorUp: Math.round((max - avg) * 10) / 10,
        };
      });
  }, [data]);

  // Flat reference speed
  const flatSpeed = useMemo(() => {
    const flat = gradeBuckets.find((b) => b.gradeValue === 0);
    return flat?.avgSpeed ?? 0;
  }, [gradeBuckets]);

  const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: Array<{ payload: DataPoint }> }) => {
    if (!active || !payload?.[0]) return null;
    const d = payload[0].payload;
    return (
      <div className="rounded-lg bg-gray-900 border border-gray-700 px-3 py-2 text-xs shadow-xl">
        <p className="text-gray-400">{d.distanceKm.toFixed(2)} km</p>
        <p className="text-orange-400">{d.altitude} m</p>
        <p className="text-cyan-400">
          {isRunning ? `${speedToPace(d.speed)} /km` : `${d.speed} km/h`}
        </p>
        <p style={{ color: gradeColor(d.grade) }}>
          {d.grade > 0 ? "+" : ""}{d.grade}%
        </p>
      </div>
    );
  };

  if (data.length === 0) {
    return (
      <div className="rounded-xl bg-gray-900 p-6 text-center text-gray-500">
        Pas de données de vitesse disponibles
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Vitesse &amp; Altitude</h3>

      {/* Combined chart */}
      <div className="rounded-xl bg-gray-900 p-4">
        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={data} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
            <defs>
              <linearGradient id="altGrad2" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f97316" stopOpacity={0.15} />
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
              yAxisId="alt"
              orientation="left"
              stroke="#f97316"
              fontSize={11}
              domain={["dataMin - 10", "dataMax + 10"]}
              tickFormatter={(v: number) => `${Math.round(v)}`}
              label={{ value: "m", position: "insideTopLeft", offset: -5, fill: "#f97316", fontSize: 11 }}
            />
            <YAxis
              yAxisId="speed"
              orientation="right"
              stroke="#06b6d4"
              fontSize={11}
              domain={[0, "dataMax + 2"]}
              tickFormatter={(v: number) => `${Math.round(v)}`}
              label={{ value: "km/h", position: "insideTopRight", offset: -5, fill: "#06b6d4", fontSize: 11 }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              yAxisId="alt"
              type="monotone"
              dataKey="altitude"
              stroke="#f97316"
              strokeWidth={1.5}
              fill="url(#altGrad2)"
              dot={false}
            />
            <Line
              yAxisId="speed"
              type="monotone"
              dataKey="speed"
              stroke="#06b6d4"
              strokeWidth={1.5}
              dot={false}
              activeDot={{ r: 3, fill: "#06b6d4" }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Speed by grade (1% buckets) */}
      <div className="rounded-xl bg-gray-900 p-4">
        <h4 className="text-sm font-medium text-gray-400 mb-4">
          Vitesse par pente (par 1%)
          <span className="ml-2 text-xs text-gray-600">barres = min/max, point = moyenne</span>
        </h4>

        {/* Bar chart with error bars for min/max */}
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={gradeBuckets} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
            <XAxis
              dataKey="label"
              stroke="#6b7280"
              fontSize={10}
              interval={0}
              angle={-45}
              textAnchor="end"
              height={50}
            />
            <YAxis
              stroke="#6b7280"
              fontSize={11}
              tickFormatter={(v: number) => `${v}`}
              label={{ value: "km/h", position: "insideTopLeft", offset: -5, fill: "#6b7280", fontSize: 11 }}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.[0]) return null;
                const b = payload[0].payload as GradeBucket;
                return (
                  <div className="rounded-lg bg-gray-900 border border-gray-700 px-3 py-2 text-xs shadow-xl space-y-1">
                    <p className="font-medium text-white">Pente {b.label}</p>
                    <div className="grid grid-cols-2 gap-x-3">
                      <span className="text-gray-400">Moy.</span>
                      <span className="text-cyan-400 text-right">{b.avgSpeed} km/h {isRunning && `(${b.avgPace} /km)`}</span>
                      <span className="text-gray-400">Min</span>
                      <span className="text-blue-400 text-right">{b.minSpeed} km/h {isRunning && `(${b.maxPace} /km)`}</span>
                      <span className="text-gray-400">Max</span>
                      <span className="text-green-400 text-right">{b.maxSpeed} km/h {isRunning && `(${b.minPace} /km)`}</span>
                    </div>
                    <p className="text-gray-600">{b.speeds.length} points</p>
                  </div>
                );
              }}
            />
            <Bar dataKey="avgSpeed" radius={[4, 4, 0, 0]}>
              {gradeBuckets.map((b, i) => (
                <Cell key={i} fill={b.color} fillOpacity={0.8} />
              ))}
              <ErrorBar dataKey="errorUp" direction="y" width={2} stroke="#ffffff40" />
              <ErrorBar dataKey="errorDown" direction="y" width={2} stroke="#ffffff40" />
            </Bar>
            {flatSpeed > 0 && (
              <ReferenceLine y={flatSpeed} stroke="#6b7280" strokeDasharray="3 3" label={{ value: "plat", fill: "#6b7280", fontSize: 10 }} />
            )}
          </BarChart>
        </ResponsiveContainer>

        {/* Table */}
        <div className="mt-4 overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-gray-900">
              <tr className="text-gray-500 text-xs">
                <th className="text-left py-1.5 pr-2">Pente</th>
                <th className="text-right py-1.5 px-2">Min</th>
                <th className="text-right py-1.5 px-2">Moy.</th>
                <th className="text-right py-1.5 px-2">Max</th>
                {isRunning && (
                  <>
                    <th className="text-right py-1.5 px-2">Allure min</th>
                    <th className="text-right py-1.5 px-2">Allure moy.</th>
                    <th className="text-right py-1.5 px-2">Allure max</th>
                  </>
                )}
                <th className="text-right py-1.5 pl-2">Points</th>
              </tr>
            </thead>
            <tbody>
              {gradeBuckets.map((b) => (
                <tr key={b.label} className="border-t border-gray-800 hover:bg-gray-800/50">
                  <td className="py-1.5 pr-2">
                    <span className="inline-block w-3 h-3 rounded-sm mr-2 align-middle" style={{ backgroundColor: b.color }} />
                    {b.label}
                  </td>
                  <td className="text-right py-1.5 px-2 text-blue-400">{b.minSpeed}</td>
                  <td className="text-right py-1.5 px-2 text-cyan-400 font-semibold">{b.avgSpeed}</td>
                  <td className="text-right py-1.5 px-2 text-green-400">{b.maxSpeed}</td>
                  {isRunning && (
                    <>
                      <td className="text-right py-1.5 px-2 text-green-400">{b.minPace}</td>
                      <td className="text-right py-1.5 px-2 text-orange-400 font-semibold">{b.avgPace}</td>
                      <td className="text-right py-1.5 px-2 text-blue-400">{b.maxPace}</td>
                    </>
                  )}
                  <td className="text-right py-1.5 pl-2 text-gray-500">{b.speeds.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
