"use client";

import { useSession } from "next-auth/react";
import { useRouter, useParams } from "next/navigation";
import { useEffect, useState } from "react";
import ElevationChart from "@/components/charts/ElevationChart";
import SpeedElevationChart from "@/components/charts/SpeedElevationChart";

interface ActivityDetail {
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
  averageCadence: number | null;
  averageWatts: number | null;
  calories: number | null;
  hasStreams: boolean;
  streams: Record<string, StreamEntry> | null;
}

interface StreamEntry {
  type: string;
  data: unknown[];
  series_type: string;
  original_size: number;
  resolution: string;
}

function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}min ${s}s`;
  return `${m}min ${s}s`;
}

function formatPace(metersPerSecond: number) {
  if (metersPerSecond === 0) return "-";
  const minPerKm = 1000 / metersPerSecond / 60;
  const mins = Math.floor(minPerKm);
  const secs = Math.round((minPerKm - mins) * 60);
  return `${mins}:${secs.toString().padStart(2, "0")} /km`;
}

export default function ActivityPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [activity, setActivity] = useState<ActivityDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/");
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated") return;

    async function fetchData() {
      try {
        // Try local DB first
        const dbRes = await fetch(`/api/activities/${id}`);
        if (dbRes.ok) {
          const data = await dbRes.json();
          setActivity(data);
          setLoading(false);
          return;
        }

        // Fallback to Strava API
        const [actRes, streamRes] = await Promise.all([
          fetch(`/api/strava/activities/${id}`),
          fetch(`/api/strava/activities/${id}/streams`),
        ]);

        if (!actRes.ok) {
          setError("Activité introuvable");
          setLoading(false);
          return;
        }

        const actData = await actRes.json();
        const streams = streamRes.ok ? await streamRes.json() : null;

        setActivity({
          name: actData.name,
          sportType: actData.sport_type,
          distance: actData.distance,
          movingTime: actData.moving_time,
          elapsedTime: actData.elapsed_time,
          totalElevationGain: actData.total_elevation_gain,
          startDateLocal: actData.start_date_local,
          averageSpeed: actData.average_speed,
          maxSpeed: actData.max_speed,
          averageHeartrate: actData.average_heartrate ?? null,
          maxHeartrate: actData.max_heartrate ?? null,
          averageCadence: actData.average_cadence ?? null,
          averageWatts: actData.average_watts ?? null,
          calories: actData.calories ?? null,
          hasStreams: !!streams,
          streams,
        });
      } catch {
        setError("Erreur réseau");
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [status, id]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="rounded-xl bg-red-900/30 p-6 text-red-400">{error}</div>
      </div>
    );
  }

  if (!activity) return null;

  const streamLabels: Record<string, string> = {
    time: "Temps (s)",
    latlng: "GPS (lat, lng)",
    distance: "Distance (m)",
    altitude: "Altitude (m)",
    velocity_smooth: "Vitesse (m/s)",
    heartrate: "FC (bpm)",
    cadence: "Cadence (rpm)",
    watts: "Puissance (W)",
    temp: "Température (°C)",
    moving: "En mouvement",
    grade_smooth: "Pente (%)",
  };

  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-5xl px-6 py-8">
        {/* Activity summary */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold">{activity.name}</h2>
          <p className="mt-1 text-gray-400">
            {activity.sportType} &middot;{" "}
            {new Date(activity.startDateLocal).toLocaleDateString("fr-FR", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>

        <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          <Stat label="Distance" value={`${(activity.distance / 1000).toFixed(2)} km`} />
          <Stat label="Durée" value={formatDuration(activity.movingTime)} />
          <Stat label="Temps écoulé" value={formatDuration(activity.elapsedTime)} />
          <Stat label="Dénivelé" value={`${Math.round(activity.totalElevationGain)} m`} />
          <Stat label="Allure moy." value={formatPace(activity.averageSpeed)} />
          <Stat label="Vitesse max" value={`${(activity.maxSpeed * 3.6).toFixed(1)} km/h`} />
          {activity.averageHeartrate && (
            <Stat label="FC moy." value={`${Math.round(activity.averageHeartrate)} bpm`} />
          )}
          {activity.maxHeartrate && (
            <Stat label="FC max" value={`${activity.maxHeartrate} bpm`} />
          )}
          {activity.averageCadence && (
            <Stat label="Cadence moy." value={`${Math.round(activity.averageCadence)} rpm`} />
          )}
          {activity.averageWatts && (
            <Stat label="Puissance moy." value={`${Math.round(activity.averageWatts)} W`} />
          )}
          {activity.calories && (
            <Stat label="Calories" value={`${Math.round(activity.calories)} kcal`} />
          )}
        </div>

        {/* Charts */}
        {activity.streams && (
          <div className="space-y-8">
            {/* Elevation profile */}
            {activity.streams.distance && activity.streams.altitude && (
              <ElevationChart streams={activity.streams} />
            )}

            {/* Speed vs Elevation & Grade */}
            {activity.streams.distance && activity.streams.altitude && activity.streams.velocity_smooth && (
              <SpeedElevationChart streams={activity.streams} sportType={activity.sportType} />
            )}

            {/* Raw streams data */}
            <details className="group">
              <summary className="cursor-pointer text-sm text-gray-500 hover:text-gray-300 transition">
                Voir les données brutes ({Object.keys(activity.streams).length} streams)
              </summary>
              <div className="mt-4 space-y-4">
                {Object.entries(activity.streams).map(([key, stream]) => (
                  <div key={key} className="rounded-xl bg-gray-900 p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <h4 className="font-medium text-orange-400">
                        {streamLabels[key] || key}
                      </h4>
                      <span className="text-xs text-gray-500">
                        {stream.original_size} points &middot; {stream.resolution}
                      </span>
                    </div>
                    <div className="max-h-60 overflow-auto rounded bg-gray-950 p-3 font-mono text-xs text-gray-300">
                      {JSON.stringify(stream.data, null, 1)}
                    </div>
                  </div>
                ))}
              </div>
            </details>
          </div>
        )}

        {!activity.streams && !activity.hasStreams && (
          <div className="rounded-xl bg-gray-900 p-6 text-center text-gray-500">
            Pas de streams disponibles pour cette activité. Synchronisez-la avec les streams depuis la page Sync.
          </div>
        )}
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-gray-900 p-4">
      <p className="text-xs text-gray-400">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}
