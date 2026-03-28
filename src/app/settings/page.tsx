"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import { ALL_SPORT_TYPES, ALL_STATS, DEFAULT_STATS_BY_SPORT, SINGLE_SPORT_ONLY_STATS, StatId } from "@/lib/statsConfig";

export default function SettingsPage() {
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();

  const [enabledSports, setEnabledSports] = useState<Set<string>>(new Set());
  const [statsBySport, setStatsBySport] = useState<Record<string, StatId[]>>({});
  const [selectedSport, setSelectedSport] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [savingSports, setSavingSports] = useState(false);
  const [savingStats, setSavingStats] = useState(false);
  const [savedSports, setSavedSports] = useState(false);
  const [savedStats, setSavedStats] = useState(false);

  useEffect(() => {
    if (authStatus === "unauthenticated") router.push("/");
  }, [authStatus, router]);

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings");
      if (res.ok) {
        const data = await res.json();
        const sports = Array.isArray(data.enabledSports) ? data.enabledSports : [];
        setEnabledSports(new Set(sports));
        setStatsBySport(data.statsBySport || {});
        if (!selectedSport) {
          setSelectedSport("Tous");
        }
      }
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [selectedSport]);

  useEffect(() => {
    if (authStatus === "authenticated") fetchSettings();
  }, [authStatus, fetchSettings]);

  async function saveSports() {
    setSavingSports(true);
    setSavedSports(false);
    try {
      const sports = Array.from(enabledSports);
      await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabledSports: sports }),
      });
      setSavedSports(true);
      setTimeout(() => setSavedSports(false), 2000);
    } catch { /* ignore */ }
    finally { setSavingSports(false); }
  }

  async function saveStats() {
    setSavingStats(true);
    setSavedStats(false);
    try {
      // Clean: remove single-sport-only stats from "Tous"
      const cleaned = { ...statsBySport };
      if (cleaned["Tous"]) {
        cleaned["Tous"] = cleaned["Tous"].filter(
          (s) => !SINGLE_SPORT_ONLY_STATS.includes(s)
        );
      }
      await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statsBySport: cleaned }),
      });
      setStatsBySport(cleaned);
      setSavedStats(true);
      setTimeout(() => setSavedStats(false), 2000);
    } catch { /* ignore */ }
    finally { setSavingStats(false); }
  }

  function toggleSport(sport: string) {
    setEnabledSports((prev) => {
      const next = new Set(prev);
      if (next.has(sport)) {
        next.delete(sport);
      } else {
        next.add(sport);
        // Initialize default stats if first time enabling
        if (!statsBySport[sport]) {
          setStatsBySport((prev) => ({
            ...prev,
            [sport]: DEFAULT_STATS_BY_SPORT[sport] || ["totals", "records"],
          }));
        }
      }
      return next;
    });
  }

  function toggleStat(sport: string, statId: StatId) {
    setStatsBySport((prev) => {
      const current = prev[sport] || [];
      const next = current.includes(statId)
        ? current.filter((s) => s !== statId)
        : [...current, statId];
      return { ...prev, [sport]: next };
    });
  }

  function selectAllStats(sport: string) {
    const available = ALL_STATS
      .filter((s) => sport !== "Tous" || !SINGLE_SPORT_ONLY_STATS.includes(s.id))
      .map((s) => s.id);
    setStatsBySport((prev) => ({
      ...prev,
      [sport]: available,
    }));
  }

  function deselectAllStats(sport: string) {
    setStatsBySport((prev) => ({
      ...prev,
      [sport]: [],
    }));
  }

  const enabledSportsArray = Array.from(enabledSports);
  const sportTabsForSettings = enabledSportsArray.length > 0 ? ["Tous", ...enabledSportsArray] : [];
  const currentStats = selectedSport ? (statsBySport[selectedSport] || []) : [];

  if (authStatus !== "authenticated") return null;

  return (
    <div className="min-h-screen">
      <main className="mx-auto max-w-5xl px-6 py-8 space-y-10">
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
          </div>
        ) : (
          <>
            {/* Section 1: Sport types */}
            <section className="rounded-xl bg-gray-900 p-6 space-y-5">
              <div>
                <h2 className="text-lg font-semibold">Types d&apos;activité suivis</h2>
                <p className="text-sm text-gray-400 mt-1">
                  Cochez les types d&apos;activité pour lesquels vous souhaitez voir les statistiques.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {ALL_SPORT_TYPES.map((sport) => {
                  const checked = enabledSports.has(sport);
                  return (
                    <label
                      key={sport}
                      className={`flex items-center gap-3 rounded-lg p-3 cursor-pointer transition ${
                        checked ? "bg-orange-500/10 ring-1 ring-orange-500/30" : "bg-gray-800 hover:bg-gray-750"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSport(sport)}
                        className="h-4 w-4 rounded border-gray-600 bg-gray-700 text-orange-500 focus:ring-orange-500"
                      />
                      <span className={`text-sm ${checked ? "text-orange-400 font-medium" : "text-gray-300"}`}>
                        {sport}
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={saveSports}
                  disabled={savingSports}
                  className="rounded-lg bg-orange-500 px-6 py-2 text-sm font-medium text-white transition hover:bg-orange-600 disabled:opacity-50"
                >
                  {savingSports ? "Enregistrement..." : "Enregistrer"}
                </button>
                {savedSports && <span className="text-sm text-green-400">Enregistré !</span>}
              </div>
            </section>

            {/* Section 2: Stats per sport */}
            <section className="rounded-xl bg-gray-900 p-6 space-y-5">
              <div>
                <h2 className="text-lg font-semibold">Statistiques par type</h2>
                <p className="text-sm text-gray-400 mt-1">
                  Choisissez un type d&apos;activité puis cochez les statistiques à afficher.
                </p>
              </div>

              {enabledSportsArray.length === 0 ? (
                <p className="text-sm text-gray-500 py-4">
                  Activez au moins un type d&apos;activité ci-dessus pour configurer ses statistiques.
                </p>
              ) : (
                <>
                  {/* Sport selector */}
                  <div className="flex flex-wrap gap-2">
                    {sportTabsForSettings.map((sport) => (
                      <button
                        key={sport}
                        onClick={() => setSelectedSport(sport)}
                        className={`rounded-full px-4 py-1.5 text-sm transition ${
                          selectedSport === sport
                            ? "bg-orange-500 text-white"
                            : "bg-gray-800 text-gray-400 hover:bg-gray-700"
                        }`}
                      >
                        {sport}
                        <span className="ml-1.5 text-xs opacity-60">
                          ({(statsBySport[sport] || []).length}/{ALL_STATS.length})
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Stats checkboxes */}
                  {selectedSport && (
                    <div className="space-y-3">
                      <div className="flex gap-3 text-xs">
                        <button
                          onClick={() => selectAllStats(selectedSport)}
                          className="text-orange-400 hover:text-orange-300"
                        >
                          Tout cocher
                        </button>
                        <button
                          onClick={() => deselectAllStats(selectedSport)}
                          className="text-gray-500 hover:text-gray-400"
                        >
                          Tout décocher
                        </button>
                      </div>

                      <div className="space-y-2">
                        {ALL_STATS
                          .filter((stat) => selectedSport !== "Tous" || !SINGLE_SPORT_ONLY_STATS.includes(stat.id))
                          .map((stat) => {
                          const checked = currentStats.includes(stat.id);
                          return (
                            <label
                              key={stat.id}
                              className={`flex items-start gap-3 rounded-lg p-3 cursor-pointer transition ${
                                checked ? "bg-orange-500/10 ring-1 ring-orange-500/30" : "bg-gray-800 hover:bg-gray-750"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleStat(selectedSport, stat.id)}
                                className="mt-0.5 h-4 w-4 rounded border-gray-600 bg-gray-700 text-orange-500 focus:ring-orange-500"
                              />
                              <div>
                                <span className={`text-sm ${checked ? "text-orange-400 font-medium" : "text-gray-300"}`}>
                                  {stat.label}
                                </span>
                                <p className="text-xs text-gray-500 mt-0.5">{stat.description}</p>
                              </div>
                            </label>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          onClick={saveStats}
                          disabled={savingStats}
                          className="rounded-lg bg-orange-500 px-6 py-2 text-sm font-medium text-white transition hover:bg-orange-600 disabled:opacity-50"
                        >
                          {savingStats ? "Enregistrement..." : "Enregistrer"}
                        </button>
                        {savedStats && <span className="text-sm text-green-400">Enregistré !</span>}
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
