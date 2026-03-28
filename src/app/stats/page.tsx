"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import { StatId } from "@/lib/statsConfig";
import { Stats } from "@/lib/statsTypes";
import TotalsCard from "@/components/stats/TotalsCard";
import RecordsCard from "@/components/stats/RecordsCard";
import VolumeChart from "@/components/stats/VolumeChart";
import PaceEvolutionChart from "@/components/stats/PaceEvolutionChart";
import ElevationProfileChart from "@/components/stats/ElevationProfileChart";
import HrEvolutionChart from "@/components/stats/HrEvolutionChart";
import SportDistributionChart from "@/components/stats/SportDistributionChart";
import GradeSpeedChart from "@/components/stats/GradeSpeedChart";
import GradeEvolutionChart from "@/components/stats/GradeEvolutionChart";

export default function StatsPage() {
  const { status: authStatus } = useSession();
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [sportType, setSportType] = useState("Tous");
  const [enabledSports, setEnabledSports] = useState<string[]>([]);
  const [statsBySport, setStatsBySport] = useState<Record<string, StatId[]>>({});
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    if (authStatus === "unauthenticated") router.push("/");
  }, [authStatus, router]);

  useEffect(() => {
    if (authStatus !== "authenticated") return;
    fetch("/api/settings").then(async (res) => {
      if (res.ok) {
        const data = await res.json();
        setEnabledSports(Array.isArray(data.enabledSports) ? data.enabledSports : []);
        setStatsBySport(data.statsBySport || {});
      }
      setSettingsLoaded(true);
    }).catch(() => setSettingsLoaded(true));
  }, [authStatus]);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (sportType !== "Tous") params.set("sport_type", sportType);
    try {
      const res = await fetch(`/api/stats?${params.toString()}`);
      if (res.ok) setStats(await res.json());
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [sportType]);

  useEffect(() => {
    if (authStatus === "authenticated" && settingsLoaded) fetchStats();
  }, [authStatus, settingsLoaded, fetchStats]);

  const visibleStats: Set<StatId> = new Set(statsBySport[sportType] || []);

  const show = (id: StatId) => visibleStats.has(id);

  const sportTabs = enabledSports.length > 0 ? ["Tous", ...enabledSports] : [];
  const noSportsEnabled = settingsLoaded && enabledSports.length === 0;

  if (authStatus !== "authenticated") return null;

  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-6xl px-6 py-8 space-y-8">
        <div className="flex items-center justify-between">
          <div className="flex flex-wrap gap-2">
            {sportTabs.map((t) => (
              <button key={t} onClick={() => setSportType(t)}
                className={`rounded-full px-4 py-1.5 text-sm transition ${sportType === t ? "bg-orange-500 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>
                {t}
              </button>
            ))}
          </div>
          <button onClick={() => router.push("/settings")}
            className="rounded-lg bg-gray-800 px-3 py-1.5 text-xs text-gray-400 transition hover:bg-gray-700 hover:text-white flex-shrink-0">
            Paramètres
          </button>
        </div>

        {noSportsEnabled ? (
          <div className="rounded-xl bg-orange-500/10 border border-orange-500/30 p-8 text-center space-y-4">
            <p className="text-lg font-semibold text-orange-400">Aucun sport configuré</p>
            <p className="text-sm text-gray-400">
              Configurez les types d&apos;activité que vous souhaitez suivre dans les paramètres.
            </p>
            <button onClick={() => router.push("/settings")}
              className="rounded-lg bg-orange-500 px-6 py-2 text-sm font-medium text-white transition hover:bg-orange-600">
              Aller aux paramètres
            </button>
          </div>
        ) : loading ? (
          <div className="flex justify-center py-20">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
          </div>
        ) : !stats || stats.totals.count === 0 ? (
          <div className="text-center py-20 text-gray-500">Aucune donnée disponible pour ce filtre.</div>
        ) : (
          <>
            {show("totals") && <TotalsCard stats={stats} />}
            {show("records") && <RecordsCard stats={stats} onActivityClick={(id) => router.push(`/activity/${id}`)} />}
            {show("volume") && <VolumeChart stats={stats} />}
            {show("pace_evolution") && <PaceEvolutionChart stats={stats} />}
            {show("elevation_profile") && <ElevationProfileChart stats={stats} />}
            {show("hr_evolution") && <HrEvolutionChart stats={stats} />}
            {show("sport_distribution") && sportType === "Tous" && <SportDistributionChart stats={stats} />}
            {show("grade_speed") && <GradeSpeedChart stats={stats} />}
            {show("grade_evolution") && <GradeEvolutionChart stats={stats} />}
          </>
        )}
      </main>
    </div>
  );
}
