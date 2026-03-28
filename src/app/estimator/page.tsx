"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useCallback, useRef } from "react";
import {
  ComposedChart, Area, Line, BarChart, Bar, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import { parseGpx, computeSegments, estimateSegments, GpxData, GpxSegment } from "@/lib/gpxParser";

interface GradeProfileEntry {
  gradePercent: number;
  avgSpeed: number;
}

interface ProfileActivity {
  id: string;
  stravaId: string;
  name: string;
  date: string;
  distance: number;
  averageSpeed: number;
  gradeStats: { gradePercent: number; avgSpeed: number }[];
}

interface StravaRoute {
  id: string;
  name: string;
  description: string;
  distance: number;
  elevationGain: number;
  type: string;
  starred: boolean;
}

function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h${m.toString().padStart(2, "0")}min`;
  return `${m}min${s.toString().padStart(2, "0")}s`;
}

function formatDistance(meters: number) {
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${Math.round(meters)} m`;
}

function speedToPace(kmh: number): string {
  if (kmh <= 0) return "-";
  const minPerKm = 60 / kmh;
  const mins = Math.floor(minPerKm);
  const secs = Math.round((minPerKm - mins) * 60);
  return `${mins}:${secs.toString().padStart(2, "0")} /km`;
}

function gradeColor(grade: number): string {
  if (grade > 10) return "#dc2626";
  if (grade > 5) return "#f97316";
  if (grade > 2) return "#eab308";
  if (grade > -2) return "#6b7280";
  if (grade > -5) return "#3b82f6";
  return "#8b5cf6";
}

export default function EstimatorPage() {
  const { status: authStatus } = useSession();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [gpxData, setGpxData] = useState<GpxData | null>(null);
  const [segments, setSegments] = useState<GpxSegment[]>([]);
  const [segmentLength, setSegmentLength] = useState(200);
  const [sportType, setSportType] = useState("Run");
  const [availableSports, setAvailableSports] = useState<string[]>([]);
  const [profileActivities, setProfileActivities] = useState<ProfileActivity[]>([]);
  const [enabledActivities, setEnabledActivities] = useState<Set<string>>(new Set());
  const [gradeProfile, setGradeProfile] = useState<Map<number, number>>(new Map());
  const [profileEntries, setProfileEntries] = useState<GradeProfileEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [noProfile, setNoProfile] = useState(false);
  const [showActivities, setShowActivities] = useState(false);
  const [stravaRoutes, setStravaRoutes] = useState<StravaRoute[]>([]);
  const [showRoutes, setShowRoutes] = useState(false);
  const [loadingRoutes, setLoadingRoutes] = useState(false);
  const [importingRouteId, setImportingRouteId] = useState<string | null>(null);

  useEffect(() => {
    if (authStatus === "unauthenticated") router.push("/");
  }, [authStatus, router]);

  // Compute profile from selected activities (simple average per grade)
  const computeProfile = useCallback((activities: ProfileActivity[], enabled: Set<string>) => {
    const selected = activities.filter((a) => enabled.has(a.id));
    if (selected.length === 0) {
      setGradeProfile(new Map());
      setProfileEntries([]);
      setNoProfile(true);
      return;
    }

    // Group by grade: collect one avgSpeed per activity per grade
    const gradeMap: Record<number, number[]> = {};
    for (const act of selected) {
      for (const gs of act.gradeStats) {
        if (!gradeMap[gs.gradePercent]) gradeMap[gs.gradePercent] = [];
        gradeMap[gs.gradePercent].push(gs.avgSpeed);
      }
    }

    // Simple average (each activity counts equally)
    const entries: GradeProfileEntry[] = Object.entries(gradeMap)
      .map(([grade, speeds]) => ({
        gradePercent: parseInt(grade),
        avgSpeed: Math.round((speeds.reduce((a, b) => a + b, 0) / speeds.length) * 100) / 100,
      }))
      .sort((a, b) => a.gradePercent - b.gradePercent);

    const map = new Map<number, number>();
    for (const e of entries) map.set(e.gradePercent, e.avgSpeed);

    setGradeProfile(map);
    setProfileEntries(entries);
    setNoProfile(entries.length === 0);
  }, []);

  // Fetch activities with grade stats
  const fetchProfile = useCallback(async (sport: string) => {
    setLoading(true);
    setNoProfile(false);
    try {
      const res = await fetch(`/api/grade-profile?sport_type=${sport}`);
      if (res.ok) {
        const data = await res.json();
        setAvailableSports(data.availableSportTypes || []);
        const acts: ProfileActivity[] = data.activities || [];
        setProfileActivities(acts);

        // Enable all by default
        const allIds = new Set(acts.map((a: ProfileActivity) => a.id));
        setEnabledActivities(allIds);
        computeProfile(acts, allIds);
      }
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [computeProfile]);

  useEffect(() => {
    if (authStatus === "authenticated") fetchProfile(sportType);
  }, [authStatus, sportType, fetchProfile]);

  // Recompute when enabled activities change
  function toggleActivity(id: string) {
    setEnabledActivities((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      computeProfile(profileActivities, next);
      return next;
    });
  }

  function toggleAllActivities() {
    if (enabledActivities.size === profileActivities.length) {
      setEnabledActivities(new Set());
      computeProfile(profileActivities, new Set());
    } else {
      const all = new Set(profileActivities.map((a) => a.id));
      setEnabledActivities(all);
      computeProfile(profileActivities, all);
    }
  }

  // Fetch Strava routes
  async function fetchStravaRoutes() {
    setLoadingRoutes(true);
    try {
      const res = await fetch("/api/strava/routes");
      if (res.ok) {
        const data = await res.json();
        setStravaRoutes(data.routes || []);
        setShowRoutes(true);
      }
    } catch { /* ignore */ }
    finally { setLoadingRoutes(false); }
  }

  // Import GPX from a Strava route
  async function importStravaRoute(routeId: string) {
    setImportingRouteId(routeId);
    try {
      const res = await fetch(`/api/strava/routes/${routeId}/gpx`);
      if (res.ok) {
        const gpxText = await res.text();
        const data = parseGpx(gpxText);
        setGpxData(data);
        setShowRoutes(false);
      }
    } catch { /* ignore */ }
    finally { setImportingRouteId(null); }
  }

  // Recompute segments when gpx, segmentLength or profile changes
  useEffect(() => {
    if (!gpxData) return;
    const segs = computeSegments(gpxData, segmentLength);
    if (gradeProfile.size > 0) {
      setSegments(estimateSegments(segs, gradeProfile));
    } else {
      setSegments(segs);
    }
  }, [gpxData, segmentLength, gradeProfile]);

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      try {
        const data = parseGpx(text);
        setGpxData(data);
      } catch {
        alert("Erreur lors du parsing du fichier GPX");
      }
    };
    reader.readAsText(file);
  }

  // Totals
  const totalEstimatedTime = segments.reduce((sum, s) => sum + (s.estimatedTime ?? 0), 0);
  const totalDistance = gpxData?.totalDistance ?? 0;
  const avgEstimatedSpeed = totalEstimatedTime > 0 ? (totalDistance / 1000) / (totalEstimatedTime / 3600) : 0;

  // Combined chart data: elevation points + segment speed overlaid
  const combinedChartData = (() => {
    if (!gpxData) return [];

    // Downsample elevation points
    const step = Math.max(1, Math.floor(gpxData.points.length / 500));
    const points = gpxData.points.filter((_, i) => i % step === 0);

    return points.map((p) => {
      const distKm = Math.round(p.distanceFromStart / 10) / 100;

      // Find which segment this point belongs to
      const seg = segments.find(
        (s) => p.distanceFromStart >= s.startDistance && p.distanceFromStart < s.endDistance
      ) ?? segments[segments.length - 1];

      return {
        distanceKm: distKm,
        altitude: Math.round(p.ele),
        speed: seg?.estimatedSpeed ?? null,
        grade: seg?.gradePercent ?? 0,
        segTime: seg?.estimatedTime ?? 0,
        segDistance: seg?.distance ?? 0,
      };
    });
  })();

  if (authStatus !== "authenticated") return null;

  const isRunning = sportType.includes("Run") || sportType.includes("Hike") || sportType.includes("Walk") || sportType.includes("Trail");

  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-6xl px-6 py-8 space-y-8">

        {/* Upload + config */}
        <div className="rounded-xl bg-gray-900 p-6 space-y-5">
          <div>
            <h2 className="text-lg font-semibold">Estimateur GPX</h2>
            <p className="text-sm text-gray-400 mt-1">
              Importez un fichier GPX et obtenez une estimation de votre temps basée sur votre profil vitesse/pente.
            </p>
          </div>

          <div className="flex flex-wrap gap-4 items-end">
            {/* File upload */}
            <div>
              <label className="block text-xs text-gray-400 mb-1">Fichier GPX</label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".gpx"
                onChange={handleFileUpload}
                className="hidden"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-orange-600"
                >
                  {gpxData ? "Changer de fichier" : "Importer un GPX"}
                </button>
                <button
                  onClick={fetchStravaRoutes}
                  disabled={loadingRoutes}
                  className="rounded-lg bg-[#FC4C02] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#e04400] disabled:opacity-50"
                >
                  {loadingRoutes ? "Chargement..." : "Depuis Strava"}
                </button>
              </div>
            </div>

            {/* Sport type */}
            <div>
              <label className="block text-xs text-gray-400 mb-1">Type d&apos;activité</label>
              <div className="flex gap-2">
                {(availableSports.length > 0 ? availableSports : ["Run", "Ride", "TrailRun", "Hike"]).map((s) => (
                  <button
                    key={s}
                    onClick={() => setSportType(s)}
                    className={`rounded-full px-3 py-1.5 text-sm transition ${
                      sportType === s ? "bg-orange-500 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Segment length */}
            <div>
              <label className="block text-xs text-gray-400 mb-1">Taille segment</label>
              <div className="flex gap-1">
                {[100, 200, 500, 1000].map((len) => (
                  <button
                    key={len}
                    onClick={() => setSegmentLength(len)}
                    className={`rounded px-2.5 py-1.5 text-xs transition ${
                      segmentLength === len ? "bg-orange-500 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"
                    }`}
                  >
                    {len >= 1000 ? `${len / 1000}km` : `${len}m`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {noProfile && (
            <div className="rounded-lg bg-yellow-500/10 border border-yellow-500/30 px-4 py-3 text-sm text-yellow-400">
              Aucune donnée vitesse/pente pour le type &quot;{sportType}&quot;. Synchronisez des activités de ce type pour obtenir une estimation.
            </div>
          )}
        </div>

        {/* Activity selection for profile */}
        {profileActivities.length > 0 && (
          <div className="rounded-xl bg-gray-900 p-5">
            <div className="flex items-center justify-between">
              <div>
                <button
                  onClick={() => setShowActivities(!showActivities)}
                  className="text-sm font-medium text-gray-300 hover:text-white transition flex items-center gap-2"
                >
                  <span className={`transition-transform ${showActivities ? "rotate-90" : ""}`}>&#9654;</span>
                  Activités utilisées pour l&apos;estimation
                  <span className="text-xs text-gray-500 font-normal">
                    ({enabledActivities.size}/{profileActivities.length} sélectionnées)
                  </span>
                </button>
              </div>
              {showActivities && (
                <button
                  onClick={toggleAllActivities}
                  className="text-xs text-orange-400 hover:text-orange-300"
                >
                  {enabledActivities.size === profileActivities.length ? "Tout désélectionner" : "Tout sélectionner"}
                </button>
              )}
            </div>

            {showActivities && (
              <div className="mt-3 space-y-1.5 max-h-64 overflow-y-auto">
                {profileActivities.map((act) => {
                  const checked = enabledActivities.has(act.id);
                  return (
                    <label
                      key={act.id}
                      className={`flex items-center gap-3 rounded-lg p-2.5 cursor-pointer transition text-sm ${
                        checked ? "bg-orange-500/10" : "bg-gray-800/50 opacity-60"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleActivity(act.id)}
                        className="h-4 w-4 rounded border-gray-600 bg-gray-700 text-orange-500 focus:ring-orange-500"
                      />
                      <span className={`flex-1 truncate ${checked ? "text-white" : "text-gray-400 line-through"}`}>
                        {act.name}
                      </span>
                      <span className="text-xs text-gray-500">{act.date}</span>
                      <span className="text-xs text-gray-500">{formatDistance(act.distance)}</span>
                      <span className="text-xs text-cyan-400">{(act.averageSpeed * 3.6).toFixed(1)} km/h</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Strava routes list */}
        {showRoutes && (
          <div className="rounded-xl bg-gray-900 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">
                Itinéraires Strava
                <span className="ml-2 text-sm font-normal text-gray-400">
                  ({stravaRoutes.length} itinéraire{stravaRoutes.length > 1 ? "s" : ""})
                </span>
              </h3>
              <button
                onClick={() => setShowRoutes(false)}
                className="text-sm text-gray-500 hover:text-gray-300 transition"
              >
                Fermer
              </button>
            </div>

            {stravaRoutes.length === 0 ? (
              <p className="text-sm text-gray-500 py-4">Aucun itinéraire trouvé sur votre compte Strava.</p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {stravaRoutes.map((route) => (
                  <div
                    key={route.id}
                    className="flex items-center gap-4 rounded-xl bg-gray-800 p-4 transition hover:bg-gray-750"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{route.name}</p>
                      <p className="text-xs text-gray-400">
                        {route.type} &middot; {formatDistance(route.distance)} &middot; {Math.round(route.elevationGain)} m D+
                        {route.starred && " &middot; ★"}
                      </p>
                    </div>
                    <button
                      onClick={() => importStravaRoute(route.id)}
                      disabled={importingRouteId === route.id}
                      className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-orange-600 disabled:opacity-50 flex-shrink-0"
                    >
                      {importingRouteId === route.id ? "Import..." : "Importer"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* GPX loaded */}
        {gpxData && (
          <>
            {/* Summary */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
              <SummaryCard label="Parcours" value={gpxData.name} small />
              <SummaryCard label="Distance" value={formatDistance(totalDistance)} />
              <SummaryCard label="D+" value={`${Math.round(gpxData.totalElevationGain)} m`} color="text-green-400" />
              <SummaryCard label="D-" value={`${Math.round(gpxData.totalElevationLoss)} m`} color="text-blue-400" />
              {totalEstimatedTime > 0 && (
                <>
                  <SummaryCard label="Temps estimé" value={formatDuration(totalEstimatedTime)} color="text-orange-400" />
                  <SummaryCard
                    label={isRunning ? "Allure estimée" : "Vitesse estimée"}
                    value={isRunning ? speedToPace(avgEstimatedSpeed) : `${avgEstimatedSpeed.toFixed(1)} km/h`}
                    color="text-cyan-400"
                  />
                </>
              )}
            </div>

            {/* Combined altitude + speed chart */}
            <div className="rounded-xl bg-gray-900 p-4">
              <h3 className="text-sm font-medium text-gray-400 mb-3">Altitude &amp; Vitesse estimée</h3>
              <ResponsiveContainer width="100%" height={350}>
                <ComposedChart data={combinedChartData} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                  <defs>
                    <linearGradient id="elevGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis
                    dataKey="distanceKm"
                    stroke="#6b7280"
                    fontSize={10}
                    tickFormatter={(v: number) => `${v.toFixed(1)}`}
                    label={{ value: "km", position: "insideBottomRight", offset: -5, fill: "#6b7280", fontSize: 10 }}
                  />
                  {/* Left: altitude */}
                  <YAxis
                    yAxisId="alt"
                    orientation="left"
                    stroke="#f97316"
                    fontSize={10}
                    domain={["dataMin - 20", "dataMax + 20"]}
                    tickFormatter={(v: number) => `${Math.round(v)}`}
                    label={{ value: "m", position: "insideTopLeft", offset: -5, fill: "#f97316", fontSize: 10 }}
                  />
                  {/* Right: speed */}
                  <YAxis
                    yAxisId="speed"
                    orientation="right"
                    stroke="#06b6d4"
                    fontSize={10}
                    domain={[0, "dataMax + 5"]}
                    tickFormatter={(v: number) => `${Math.round(v)}`}
                    label={{ value: "km/h", position: "insideTopRight", offset: -5, fill: "#06b6d4", fontSize: 10 }}
                  />
                  <Tooltip content={({ active, payload }) => {
                    if (!active || !payload?.[0]) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="rounded-lg bg-gray-900 border border-gray-700 px-3 py-2 text-xs shadow-xl space-y-0.5">
                        <p className="text-gray-400">{d.distanceKm} km</p>
                        <p className="text-orange-400">{d.altitude} m</p>
                        {d.speed !== null && (
                          <>
                            <p className="text-cyan-400">{d.speed} km/h</p>
                            {isRunning && <p className="text-orange-300">{speedToPace(d.speed)}</p>}
                            <p style={{ color: gradeColor(d.grade) }}>
                              Pente : {d.grade > 0 ? "+" : ""}{d.grade}%
                            </p>
                          </>
                        )}
                      </div>
                    );
                  }} />
                  <Area
                    yAxisId="alt"
                    type="monotone"
                    dataKey="altitude"
                    stroke="#f97316"
                    strokeWidth={2}
                    fill="url(#elevGrad)"
                    dot={false}
                  />
                  {gradeProfile.size > 0 && (
                    <Line
                      yAxisId="speed"
                      type="stepAfter"
                      dataKey="speed"
                      stroke="#06b6d4"
                      strokeWidth={2}
                      dot={false}
                      connectNulls
                    />
                  )}
                  {avgEstimatedSpeed > 0 && (
                    <ReferenceLine
                      yAxisId="speed"
                      y={avgEstimatedSpeed}
                      stroke="#6b7280"
                      strokeDasharray="3 3"
                      label={{ value: `moy ${avgEstimatedSpeed.toFixed(1)} km/h`, fill: "#6b7280", fontSize: 10 }}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* Segments table */}
            {segments.length > 0 && gradeProfile.size > 0 && (
              <div className="rounded-xl bg-gray-900 p-4">
                <h3 className="text-sm font-medium text-gray-400 mb-3">Détail par segment</h3>
                <div className="overflow-x-auto max-h-96 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-gray-900">
                      <tr className="text-gray-500 text-xs">
                        <th className="text-left py-1.5 pr-2">#</th>
                        <th className="text-right py-1.5 px-2">Début</th>
                        <th className="text-right py-1.5 px-2">Distance</th>
                        <th className="text-right py-1.5 px-2">Pente</th>
                        <th className="text-right py-1.5 px-2">D+</th>
                        <th className="text-right py-1.5 px-2">Vitesse</th>
                        {isRunning && <th className="text-right py-1.5 px-2">Allure</th>}
                        <th className="text-right py-1.5 px-2">Temps</th>
                        <th className="text-right py-1.5 pl-2">Temps cumulé</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        let cumTime = 0;
                        return segments.map((s, i) => {
                          cumTime += s.estimatedTime ?? 0;
                          return (
                            <tr key={i} className="border-t border-gray-800 hover:bg-gray-800/50">
                              <td className="py-1.5 pr-2 text-gray-500">{i + 1}</td>
                              <td className="text-right py-1.5 px-2">{(s.startDistance / 1000).toFixed(2)} km</td>
                              <td className="text-right py-1.5 px-2">{formatDistance(s.distance)}</td>
                              <td className="text-right py-1.5 px-2" style={{ color: gradeColor(s.gradePercent) }}>
                                {s.gradePercent > 0 ? "+" : ""}{s.gradePercent}%
                              </td>
                              <td className="text-right py-1.5 px-2 text-green-400">
                                {s.elevationGain > 0 ? `+${Math.round(s.elevationGain)}` : "0"} m
                              </td>
                              <td className="text-right py-1.5 px-2 text-cyan-400">
                                {s.estimatedSpeed ?? "-"} km/h
                              </td>
                              {isRunning && (
                                <td className="text-right py-1.5 px-2 text-orange-400">
                                  {s.estimatedSpeed ? speedToPace(s.estimatedSpeed) : "-"}
                                </td>
                              )}
                              <td className="text-right py-1.5 px-2">{s.estimatedTime ? formatDuration(s.estimatedTime) : "-"}</td>
                              <td className="text-right py-1.5 pl-2 font-medium text-orange-400">{formatDuration(cumTime)}</td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Grade profile used */}
            {profileEntries.length > 0 && (
              <details className="group">
                <summary className="cursor-pointer text-sm text-gray-500 hover:text-gray-300 transition">
                  Voir le profil vitesse/pente utilisé ({profileEntries.length} points)
                </summary>
                <div className="mt-3 rounded-xl bg-gray-900 p-4">
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={profileEntries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis dataKey="gradePercent" stroke="#6b7280" fontSize={10} tickFormatter={(v: number) => `${v}%`} />
                      <YAxis stroke="#6b7280" fontSize={10}
                        label={{ value: "km/h", position: "insideTopLeft", offset: -5, fill: "#6b7280", fontSize: 10 }} />
                      <Tooltip content={({ active, payload }) => {
                        if (!active || !payload?.[0]) return null;
                        const d = payload[0].payload as GradeProfileEntry;
                        return (
                          <div className="rounded-lg bg-gray-900 border border-gray-700 px-3 py-2 text-xs shadow-xl">
                            <p className="text-white">Pente {d.gradePercent}%</p>
                            <p className="text-cyan-400">{d.avgSpeed} km/h {isRunning && `(${speedToPace(d.avgSpeed)})`}</p>
                          </div>
                        );
                      }} />
                      <Bar dataKey="avgSpeed" radius={[3, 3, 0, 0]}>
                        {profileEntries.map((d, i) => (
                          <Cell key={i} fill={gradeColor(d.gradePercent)} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </details>
            )}
          </>
        )}

        {/* Empty state */}
        {!gpxData && !loading && (
          <div className="rounded-xl bg-gray-900 p-12 text-center space-y-4">
            <svg className="mx-auto h-16 w-16 text-gray-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 8.25H7.5a2.25 2.25 0 00-2.25 2.25v9a2.25 2.25 0 002.25 2.25h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25H15m0-3l-3-3m0 0l-3 3m3-3V15" />
            </svg>
            <p className="text-gray-400">Importez un fichier GPX pour commencer l&apos;estimation</p>
            <p className="text-xs text-gray-600">
              L&apos;estimation se base sur vos données de vitesse réelles par tranche de pente
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

function SummaryCard({ label, value, color = "text-white", small = false }: {
  label: string; value: string; color?: string; small?: boolean;
}) {
  return (
    <div className="rounded-xl bg-gray-900 p-4">
      <p className="text-xs text-gray-400">{label}</p>
      <p className={`mt-1 font-semibold ${color} ${small ? "text-sm truncate" : "text-lg"}`}>{value}</p>
    </div>
  );
}
