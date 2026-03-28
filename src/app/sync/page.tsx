"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useCallback } from "react";

interface ActivityItem {
  stravaId: number;
  name: string;
  sportType: string;
  distance: number;
  movingTime: number;
  elapsedTime: number;
  startDateLocal: string;
  totalElevationGain: number;
  averageSpeed: number;
  maxSpeed: number;
  averageHeartrate: number | null;
  maxHeartrate: number | null;
  averageCadence: number | null;
  averageWatts: number | null;
  calories: number | null;
  alreadySynced: boolean;
  hasStreams: boolean;
}

interface SyncProgress {
  synced: number;
  failed: number;
  total: number;
  current: string;
}

type SyncMode = "date_range" | "sport_type" | "last_n";

const SPORT_TYPES = [
  "Run", "Ride", "Swim", "Hike", "Walk", "TrailRun",
  "VirtualRide", "VirtualRun", "WeightTraining", "Workout", "Yoga",
];

function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h${m.toString().padStart(2, "0")}`;
  return `${m}min`;
}

function formatDistance(meters: number) {
  return `${(meters / 1000).toFixed(1)} km`;
}

export default function SyncPage() {
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();

  const [mode, setMode] = useState<SyncMode>("last_n");
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [listLoaded, setListLoaded] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState<SyncProgress | null>(null);
  const [syncDone, setSyncDone] = useState(false);
  const [syncSkipped, setSyncSkipped] = useState(0);
  const [syncedInDb, setSyncedInDb] = useState(0);
  const [rateLimits, setRateLimits] = useState<{
    fifteen_min: { used: number; limit: number };
    daily: { used: number; limit: number };
  } | null>(null);
  const [rateLimitError, setRateLimitError] = useState(false);
  const [recomputing, setRecomputing] = useState(false);
  const [recomputeProgress, setRecomputeProgress] = useState<{ processed: number; total: number } | null>(null);
  const [recomputeDone, setRecomputeDone] = useState(false);

  // Filters
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sportType, setSportType] = useState("Run");
  const [lastN, setLastN] = useState(20);

  useEffect(() => {
    if (authStatus === "unauthenticated") router.push("/");
  }, [authStatus, router]);

  // Fetch synced count
  const fetchSyncedCount = useCallback(async () => {
    try {
      const res = await fetch("/api/strava/sync/status");
      if (res.ok) {
        const data = await res.json();
        setSyncedInDb(data.syncedCount);
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (authStatus === "authenticated") fetchSyncedCount();
  }, [authStatus, fetchSyncedCount]);

  async function fetchActivities() {
    setLoading(true);
    setListLoaded(false);
    setSyncDone(false);
    const params = new URLSearchParams();

    if (mode === "date_range") {
      if (dateFrom) params.set("after", dateFrom);
      if (dateTo) params.set("before", dateTo);
    } else if (mode === "sport_type") {
      params.set("sport_type", sportType);
    } else if (mode === "last_n") {
      params.set("limit", String(lastN));
    }

    setRateLimitError(false);
    try {
      const res = await fetch(`/api/strava/sync/list?${params.toString()}`);
      const data = await res.json();

      if (res.status === 429 || data.rateLimited) {
        setRateLimitError(true);
        setLoading(false);
        return;
      }

      if (res.ok) {
        setActivities(data.activities);
        if (data.rateLimits) setRateLimits(data.rateLimits);
        const nonSynced = new Set<number>(
          data.activities
            .filter((a: ActivityItem) => !a.alreadySynced)
            .map((a: ActivityItem) => a.stravaId)
        );
        setSelected(nonSynced);
        setListLoaded(true);
      }
    } catch { /* ignore */ }
    finally {
      setLoading(false);
    }
  }

  async function startSync() {
    if (selected.size === 0) return;

    const toSync = activities.filter((a) => selected.has(a.stravaId));
    const payload = toSync.map((a) => ({
      id: a.stravaId,
      name: a.name,
      sport_type: a.sportType,
      distance: a.distance,
      moving_time: a.movingTime,
      elapsed_time: a.elapsedTime,
      total_elevation_gain: a.totalElevationGain,
      start_date_local: a.startDateLocal,
      average_speed: a.averageSpeed,
      max_speed: a.maxSpeed,
      average_heartrate: a.averageHeartrate,
      max_heartrate: a.maxHeartrate,
      average_cadence: a.averageCadence,
      average_watts: a.averageWatts,
      calories: a.calories,
    }));

    setSyncing(true);
    setProgress(null);
    setSyncDone(false);
    setSyncSkipped(0);

    try {
      const res = await fetch("/api/strava/sync/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activities: payload }),
      });

      if (!res.ok || !res.body) {
        setSyncing(false);
        return;
      }

      // Read streaming response line by line
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const msg = JSON.parse(line);
            if (msg.type === "start" && msg.skipped) {
              setSyncSkipped(msg.skipped);
            } else if (msg.type === "progress") {
              setProgress({
                synced: msg.synced,
                failed: msg.failed,
                total: msg.total,
                current: msg.current,
              });
            } else if (msg.type === "done") {
              setProgress({
                synced: msg.synced,
                failed: msg.failed,
                total: msg.total,
                current: "",
              });
              setSyncDone(true);
            }
          } catch { /* ignore parse errors */ }
        }
      }
    } catch { /* ignore */ }
    finally {
      setSyncing(false);
      fetchSyncedCount();
    }
  }

  async function recomputeStats() {
    setRecomputing(true);
    setRecomputeProgress(null);
    setRecomputeDone(false);

    try {
      const res = await fetch("/api/strava/sync/recompute-stats", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setRecomputeProgress({ processed: data.processed, total: data.total });
        setRecomputeDone(true);
      }
    } catch { /* ignore */ }
    finally { setRecomputing(false); }
  }

  function toggleSelect(stravaId: number) {
    if (syncing) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(stravaId)) next.delete(stravaId);
      else next.add(stravaId);
      return next;
    });
  }

  function toggleAll() {
    if (syncing) return;
    const nonSynced = activities.filter((a) => !a.alreadySynced);
    if (selected.size === nonSynced.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(nonSynced.map((a) => a.stravaId)));
    }
  }

  const selectedCount = selected.size;
  const nonSyncedInList = activities.filter((a) => !a.alreadySynced).length;

  if (authStatus !== "authenticated") return null;

  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-5xl px-6 py-8 space-y-8">

        {/* Quota Strava */}
        {rateLimits && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <QuotaCard
              label="Requêtes 15 min"
              used={rateLimits.fifteen_min.used}
              limit={rateLimits.fifteen_min.limit}
            />
            <QuotaCard
              label="Requêtes jour"
              used={rateLimits.daily.used}
              limit={rateLimits.daily.limit}
            />
            <div className="rounded-xl bg-gray-900 p-4">
              <p className="text-xs text-gray-400">Activités en base</p>
              <p className="mt-1 text-lg font-semibold text-orange-400">{syncedInDb}</p>
            </div>
          </div>
        )}

        {/* Rate limit error */}
        {rateLimitError && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-4">
            <p className="font-medium text-red-400">Limite Strava atteinte</p>
            <p className="text-sm text-gray-400 mt-1">
              Vous avez dépassé le quota de requêtes. Réessayez dans quelques minutes.
            </p>
          </div>
        )}

        {/* Sync progress overlay */}
        {syncing && progress && (
          <div className="rounded-xl bg-orange-500/10 border border-orange-500/30 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-orange-400 text-lg">
                Synchronisation en cours...
              </p>
              <p className="text-sm text-gray-400">
                {progress.synced + progress.failed}/{progress.total}
              </p>
            </div>
            <div className="h-3 rounded-full bg-gray-800 overflow-hidden">
              <div
                className="h-full bg-orange-500 rounded-full transition-all duration-300"
                style={{
                  width: `${progress.total > 0 ? ((progress.synced + progress.failed) / progress.total) * 100 : 0}%`,
                }}
              />
            </div>
            <p className="text-sm text-gray-400">
              Activité en cours : <span className="text-white">{progress.current}</span>
            </p>
            {progress.failed > 0 && (
              <p className="text-sm text-red-400">
                {progress.failed} erreur{progress.failed > 1 ? "s" : ""}
              </p>
            )}
            <p className="text-xs text-gray-500">
              Ne quittez pas cette page pendant le téléchargement.
            </p>
          </div>
        )}

        {/* Sync done message */}
        {syncDone && progress && (
          <div className={`rounded-xl p-6 ${
            progress.failed > 0 && progress.synced === 0
              ? "bg-red-500/10 border border-red-500/30"
              : "bg-green-500/10 border border-green-500/30"
          }`}>
            <p className={`font-semibold ${
              progress.failed > 0 && progress.synced === 0 ? "text-red-400" : "text-green-400"
            }`}>
              Synchronisation terminée !
            </p>
            <div className="text-sm text-gray-400 mt-1 space-y-0.5">
              {progress.synced > 0 && (
                <p>{progress.synced} activité{progress.synced > 1 ? "s" : ""} synchronisée{progress.synced > 1 ? "s" : ""}</p>
              )}
              {syncSkipped > 0 && (
                <p>{syncSkipped} activité{syncSkipped > 1 ? "s" : ""} déjà en base (ignorée{syncSkipped > 1 ? "s" : ""})</p>
              )}
              {progress.failed > 0 && (
                <p className="text-red-400">{progress.failed} erreur{progress.failed > 1 ? "s" : ""}</p>
              )}
              {progress.synced === 0 && syncSkipped === 0 && progress.failed === 0 && (
                <p>Toutes les activités étaient déjà synchronisées.</p>
              )}
            </div>
          </div>
        )}

        {/* Recompute stats */}
        <div className="rounded-xl bg-gray-900 p-5 flex items-center justify-between">
          <div>
            <p className="font-medium">Recalculer les statistiques</p>
            <p className="text-xs text-gray-400 mt-1">
              Recalcule les stats vitesse/pente pour toutes les activités déjà synchronisées (aucun appel Strava)
            </p>
          </div>
          <div className="flex items-center gap-4 flex-shrink-0">
            {recomputing && recomputeProgress && (
              <span className="text-sm text-gray-400">
                {recomputeProgress.processed}/{recomputeProgress.total}
              </span>
            )}
            {recomputeDone && recomputeProgress && (
              <span className="text-sm text-green-400">
                {recomputeProgress.processed}/{recomputeProgress.total} recalculées
              </span>
            )}
            <button
              onClick={recomputeStats}
              disabled={recomputing || syncing}
              className="rounded-lg bg-gray-700 px-4 py-2 text-sm font-medium transition hover:bg-gray-600 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {recomputing ? "Calcul en cours..." : "Recalculer"}
            </button>
          </div>
        </div>

        {/* Mode selection */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Mode d&apos;import</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <ModeButton
              active={mode === "date_range"}
              disabled={syncing}
              onClick={() => { setMode("date_range"); setListLoaded(false); }}
              title="Par plage de dates"
              desc="Sélectionner une période"
            />
            <ModeButton
              active={mode === "sport_type"}
              disabled={syncing}
              onClick={() => { setMode("sport_type"); setListLoaded(false); }}
              title="Par type d'activité"
              desc="Run, Ride, Swim..."
            />
            <ModeButton
              active={mode === "last_n"}
              disabled={syncing}
              onClick={() => { setMode("last_n"); setListLoaded(false); }}
              title="Dernières activités"
              desc="Les X plus récentes"
            />
          </div>
        </div>

        {/* Filters */}
        <div className="rounded-xl bg-gray-900 p-6 space-y-4">
          {mode === "date_range" && (
            <div className="flex gap-4 flex-wrap">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Date début</label>
                <input
                  type="date"
                  value={dateFrom}
                  disabled={syncing}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="rounded-lg bg-gray-800 px-3 py-2 text-sm disabled:opacity-30"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Date fin</label>
                <input
                  type="date"
                  value={dateTo}
                  disabled={syncing}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="rounded-lg bg-gray-800 px-3 py-2 text-sm disabled:opacity-30"
                />
              </div>
            </div>
          )}

          {mode === "sport_type" && (
            <div>
              <label className="block text-xs text-gray-400 mb-1">Type d&apos;activité</label>
              <select
                value={sportType}
                disabled={syncing}
                onChange={(e) => setSportType(e.target.value)}
                className="rounded-lg bg-gray-800 px-3 py-2 text-sm disabled:opacity-30"
              >
                {SPORT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          )}

          {mode === "last_n" && (
            <div>
              <label className="block text-xs text-gray-400 mb-1">Nombre d&apos;activités</label>
              <input
                type="number"
                min={1}
                max={500}
                value={lastN}
                disabled={syncing}
                onChange={(e) => setLastN(parseInt(e.target.value) || 20)}
                className="rounded-lg bg-gray-800 px-3 py-2 text-sm w-24 disabled:opacity-30"
              />
            </div>
          )}

          <button
            onClick={fetchActivities}
            disabled={loading || syncing}
            className="rounded-lg bg-orange-500 px-6 py-2 font-medium text-white transition hover:bg-orange-600 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            {loading ? "Chargement..." : "Récupérer la liste"}
          </button>
        </div>

        {/* Activities list */}
        {listLoaded && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                {activities.length} activité{activities.length > 1 ? "s" : ""} trouvée{activities.length > 1 ? "s" : ""}
                {nonSyncedInList < activities.length && (
                  <span className="ml-2 text-sm font-normal text-gray-400">
                    ({activities.length - nonSyncedInList} déjà sync)
                  </span>
                )}
              </h2>
              {nonSyncedInList > 0 && (
                <button
                  onClick={toggleAll}
                  disabled={syncing}
                  className="text-sm text-orange-400 hover:text-orange-300 disabled:opacity-30"
                >
                  {selected.size === nonSyncedInList ? "Tout désélectionner" : "Tout sélectionner"}
                </button>
              )}
            </div>

            {/* Estimation */}
            {selectedCount > 0 && !syncing && (
              <div className="rounded-lg bg-gray-800 px-4 py-3 text-sm flex items-center justify-between">
                <span>
                  <span className="font-medium text-orange-400">{selectedCount}</span>{" "}
                  activité{selectedCount > 1 ? "s" : ""} sélectionnée{selectedCount > 1 ? "s" : ""}
                </span>
                <span className="text-gray-400">
                  ~{Math.max(1, Math.ceil(selectedCount * 3 / 60))} min
                </span>
              </div>
            )}

            {/* List */}
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {activities.map((a) => (
                <div
                  key={a.stravaId}
                  onClick={() => !a.alreadySynced && toggleSelect(a.stravaId)}
                  className={`flex items-center gap-4 rounded-xl p-4 transition ${
                    syncing ? "opacity-50 cursor-not-allowed" :
                    a.alreadySynced ? "bg-gray-900/50 opacity-50 cursor-default" :
                    selected.has(a.stravaId) ? "bg-orange-500/10 border border-orange-500/30 cursor-pointer" :
                    "bg-gray-900 hover:bg-gray-800 cursor-pointer"
                  }`}
                >
                  <div
                    className={`h-5 w-5 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                      a.alreadySynced ? "border-green-500 bg-green-500/20" :
                      selected.has(a.stravaId) ? "border-orange-500 bg-orange-500" :
                      "border-gray-600"
                    }`}
                  >
                    {(a.alreadySynced || selected.has(a.stravaId)) && (
                      <svg className="h-3 w-3 text-white" viewBox="0 0 12 12">
                        <path d="M10 3L4.5 8.5 2 6" stroke="currentColor" strokeWidth="2" fill="none" />
                      </svg>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{a.name}</p>
                    <p className="text-xs text-gray-400">
                      {new Date(a.startDateLocal).toLocaleDateString("fr-FR", {
                        day: "numeric", month: "short", year: "numeric",
                      })}
                    </p>
                  </div>
                  <div className="text-right text-sm flex-shrink-0">
                    <p className="text-gray-300">{formatDistance(a.distance)}</p>
                    <p className="text-xs text-gray-500">{formatDuration(a.movingTime)}</p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs flex-shrink-0 ${
                      a.alreadySynced ? "bg-green-500/20 text-green-400" : "bg-gray-800 text-gray-400"
                    }`}
                  >
                    {a.alreadySynced ? "Déjà sync" : a.sportType}
                  </span>
                </div>
              ))}
            </div>

            {/* Sync button */}
            {selectedCount > 0 && (
              <button
                onClick={startSync}
                disabled={syncing}
                className="w-full rounded-xl bg-orange-500 py-3 text-lg font-semibold text-white transition hover:bg-orange-600 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                {syncing
                  ? `Synchronisation... ${progress ? `${progress.synced + progress.failed}/${progress.total}` : ""}`
                  : `Synchroniser ${selectedCount} activité${selectedCount > 1 ? "s" : ""}`}
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function QuotaCard({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = limit > 0 ? (used / limit) * 100 : 0;
  const color = pct > 90 ? "bg-red-500" : pct > 70 ? "bg-yellow-500" : "bg-green-500";

  return (
    <div className="rounded-xl bg-gray-900 p-4">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-gray-400">{label}</p>
        <p className={`text-xs ${pct > 90 ? "text-red-400" : "text-gray-500"}`}>
          {used}/{limit}
        </p>
      </div>
      <div className="h-1.5 rounded-full bg-gray-800 overflow-hidden">
        <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function ModeButton({
  active, disabled, onClick, title, desc,
}: {
  active: boolean; disabled: boolean; onClick: () => void; title: string; desc: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`rounded-xl p-4 text-left transition disabled:opacity-30 disabled:cursor-not-allowed ${
        active ? "bg-orange-500/10 border border-orange-500/30" : "bg-gray-900 hover:bg-gray-800"
      }`}
    >
      <p className={`font-medium ${active ? "text-orange-400" : ""}`}>{title}</p>
      <p className="text-xs text-gray-400 mt-1">{desc}</p>
    </button>
  );
}
