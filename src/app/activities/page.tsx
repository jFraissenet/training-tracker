"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useCallback } from "react";

interface Activity {
  id: string;
  stravaId: string;
  name: string;
  sportType: string;
  distance: number;
  movingTime: number;
  elapsedTime: number;
  totalElevationGain: number;
  startDateLocal: string;
  averageSpeed: number;
  maxSpeed: number;
  averageHeartrate: number | null;
  maxHeartrate: number | null;
  calories: number | null;
  hasStreams: boolean;
}

const SPORT_TYPES = [
  "Tous", "Run", "Ride", "Swim", "Hike", "Walk", "TrailRun",
  "VirtualRide", "VirtualRun", "WeightTraining", "Workout", "Yoga",
];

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

function formatPace(metersPerSecond: number, sportType: string) {
  if (metersPerSecond === 0) return "-";
  if (sportType.includes("Ride") || sportType.includes("Virtual")) {
    return `${(metersPerSecond * 3.6).toFixed(1)} km/h`;
  }
  const minPerKm = 1000 / metersPerSecond / 60;
  const mins = Math.floor(minPerKm);
  const secs = Math.round((minPerKm - mins) * 60);
  return `${mins}:${secs.toString().padStart(2, "0")} /km`;
}

function sportIcon(sportType: string) {
  const icons: Record<string, string> = {
    Run: "\u{1F3C3}", TrailRun: "\u26F0\uFE0F", Ride: "\u{1F6B4}", VirtualRide: "\u{1F6B4}",
    Swim: "\u{1F3CA}", Hike: "\u{1F6B6}", Walk: "\u{1F6B6}", WeightTraining: "\u{1F3CB}\uFE0F",
    Workout: "\u{1F4AA}", Yoga: "\u{1F9D8}", VirtualRun: "\u{1F3C3}",
  };
  return icons[sportType] || "\u26A1";
}

export default function ActivitiesPage() {
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();

  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [sportTypes, setSportTypes] = useState<Set<string>>(new Set());
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [distanceMin, setDistanceMin] = useState("");
  const [distanceMax, setDistanceMax] = useState("");
  const [sortBy, setSortBy] = useState("startDateLocal");
  const [sortOrder, setSortOrder] = useState("desc");

  useEffect(() => {
    if (authStatus === "unauthenticated") router.push("/");
  }, [authStatus, router]);

  const fetchActivities = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (sportTypes.size > 0) params.set("sport_types", Array.from(sportTypes).join(","));
    if (dateFrom) params.set("date_from", dateFrom);
    if (dateTo) params.set("date_to", dateTo);
    if (distanceMin) params.set("distance_min", distanceMin);
    if (distanceMax) params.set("distance_max", distanceMax);
    params.set("sort_by", sortBy);
    params.set("sort_order", sortOrder);

    try {
      const res = await fetch(`/api/activities?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setActivities(data.activities);
      }
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [sportTypes, dateFrom, dateTo, distanceMin, distanceMax, sortBy, sortOrder]);

  useEffect(() => {
    if (authStatus === "authenticated") fetchActivities();
  }, [authStatus, fetchActivities]);

  // Stats summary
  const totalDistance = activities.reduce((sum, a) => sum + a.distance, 0);
  const totalTime = activities.reduce((sum, a) => sum + a.movingTime, 0);
  const totalElevation = activities.reduce((sum, a) => sum + a.totalElevationGain, 0);

  if (authStatus !== "authenticated") return null;

  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-6xl px-6 py-8 space-y-6">

        {/* Filters */}
        <div className="rounded-xl bg-gray-900 p-5 space-y-4">
          {/* Sport type chips */}
          <div>
            <label className="block text-xs text-gray-400 mb-2">Type d&apos;activité</label>
            <div className="flex flex-wrap gap-2">
              {SPORT_TYPES.filter((t) => t !== "Tous").map((t) => {
                const active = sportTypes.has(t);
                return (
                  <button
                    key={t}
                    onClick={() => {
                      setSportTypes((prev) => {
                        const next = new Set(prev);
                        if (next.has(t)) next.delete(t);
                        else next.add(t);
                        return next;
                      });
                    }}
                    className={`rounded-full px-3 py-1.5 text-sm transition ${
                      active
                        ? "bg-orange-500 text-white"
                        : "bg-gray-800 text-gray-400 hover:bg-gray-700"
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
              {sportTypes.size > 0 && (
                <button
                  onClick={() => setSportTypes(new Set())}
                  className="rounded-full px-3 py-1.5 text-sm bg-gray-800 text-gray-500 hover:bg-gray-700 transition"
                >
                  Effacer
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-4 items-end">
            {/* Dates */}
            <div>
              <label className="block text-xs text-gray-400 mb-1">Du</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="rounded-lg bg-gray-800 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Au</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="rounded-lg bg-gray-800 px-3 py-2 text-sm"
              />
            </div>

            {/* Distance */}
            <div>
              <label className="block text-xs text-gray-400 mb-1">Distance min (km)</label>
              <input
                type="number"
                min={0}
                step={0.5}
                value={distanceMin}
                onChange={(e) => setDistanceMin(e.target.value)}
                className="rounded-lg bg-gray-800 px-3 py-2 text-sm w-24"
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Distance max (km)</label>
              <input
                type="number"
                min={0}
                step={0.5}
                value={distanceMax}
                onChange={(e) => setDistanceMax(e.target.value)}
                className="rounded-lg bg-gray-800 px-3 py-2 text-sm w-24"
                placeholder="∞"
              />
            </div>

            {/* Sort */}
            <div>
              <label className="block text-xs text-gray-400 mb-1">Trier par</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-lg bg-gray-800 px-3 py-2 text-sm"
              >
                <option value="startDateLocal">Date</option>
                <option value="distance">Distance</option>
                <option value="movingTime">Durée</option>
                <option value="totalElevationGain">Dénivelé</option>
                <option value="averageSpeed">Vitesse</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Ordre</label>
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="rounded-lg bg-gray-800 px-3 py-2 text-sm"
              >
                <option value="desc">Décroissant</option>
                <option value="asc">Croissant</option>
              </select>
            </div>
          </div>
        </div>

        {/* Summary stats */}
        {activities.length > 0 && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <StatCard label="Distance totale" value={formatDistance(totalDistance)} />
            <StatCard label="Temps total" value={formatDuration(totalTime)} />
            <StatCard label="Dénivelé total" value={`${Math.round(totalElevation)} m`} />
            <StatCard label="Activités" value={String(activities.length)} />
          </div>
        )}

        {/* Activities list */}
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
          </div>
        ) : activities.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            Aucune activité trouvée. Synchronisez vos activités depuis la page Sync.
          </div>
        ) : (
          <div className="space-y-2">
            {activities.map((a) => (
              <div
                key={a.id}
                onClick={() => router.push(`/activity/${a.stravaId}`)}
                className="flex items-center gap-4 rounded-xl bg-gray-900 p-4 transition cursor-pointer hover:bg-gray-800"
              >
                {/* Icon */}
                <span className="text-2xl flex-shrink-0 w-10 text-center">
                  {sportIcon(a.sportType)}
                </span>

                {/* Name + date */}
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{a.name}</p>
                  <p className="text-xs text-gray-400">
                    {new Date(a.startDateLocal).toLocaleDateString("fr-FR", {
                      weekday: "short", day: "numeric", month: "short", year: "numeric",
                      hour: "2-digit", minute: "2-digit",
                    })}
                  </p>
                </div>

                {/* Distance */}
                <div className="text-right flex-shrink-0 w-20">
                  <p className="font-semibold text-orange-400">{formatDistance(a.distance)}</p>
                </div>

                {/* Duration */}
                <div className="text-right flex-shrink-0 w-24 hidden sm:block">
                  <p className="text-sm text-gray-300">{formatDuration(a.movingTime)}</p>
                </div>

                {/* Pace/Speed */}
                <div className="text-right flex-shrink-0 w-24 hidden md:block">
                  <p className="text-sm text-gray-300">{formatPace(a.averageSpeed, a.sportType)}</p>
                </div>

                {/* Elevation */}
                <div className="text-right flex-shrink-0 w-16 hidden lg:block">
                  <p className="text-sm text-gray-300">{Math.round(a.totalElevationGain)} m</p>
                </div>

                {/* HR */}
                <div className="text-right flex-shrink-0 w-16 hidden lg:block">
                  {a.averageHeartrate ? (
                    <p className="text-sm text-red-400">{Math.round(a.averageHeartrate)} bpm</p>
                  ) : (
                    <p className="text-sm text-gray-600">-</p>
                  )}
                </div>

                {/* Streams badge */}
                <div className="flex-shrink-0">
                  {a.hasStreams ? (
                    <span className="rounded-full bg-green-500/20 px-2 py-0.5 text-xs text-green-400">
                      Streams
                    </span>
                  ) : (
                    <span className="rounded-full bg-gray-800 px-2 py-0.5 text-xs text-gray-500">
                      Meta
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-gray-900 p-4">
      <p className="text-xs text-gray-400">{label}</p>
      <p className="mt-1 text-lg font-semibold text-orange-400">{value}</p>
    </div>
  );
}
