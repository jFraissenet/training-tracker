"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function Dashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/");
    }
  }, [status, router]);

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
      </div>
    );
  }

  if (!session) return null;

  return (
    <div className="min-h-screen">
      {/* Content */}
      <main className="mx-auto max-w-5xl px-6 py-10">
        <h2 className="text-2xl font-bold">
          Bienvenue, {session.user?.name}
        </h2>
        <p className="mt-2 text-gray-400">
          Tes stats et graphiques apparaîtront ici.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <button
            onClick={() => router.push("/activities")}
            className="group flex flex-col items-center gap-4 rounded-2xl bg-gray-900 p-10 transition hover:bg-gray-800 hover:ring-2 hover:ring-orange-500/50"
          >
            <svg className="h-16 w-16 text-orange-500 transition group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 010 3.75H5.625a1.875 1.875 0 010-3.75z" />
            </svg>
            <span className="text-xl font-semibold">Activités</span>
            <span className="text-sm text-gray-400">Voir toutes tes activités synchronisées</span>
          </button>

          <button
            onClick={() => router.push("/stats")}
            className="group flex flex-col items-center gap-4 rounded-2xl bg-gray-900 p-10 transition hover:bg-gray-800 hover:ring-2 hover:ring-orange-500/50"
          >
            <svg className="h-16 w-16 text-orange-500 transition group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
            </svg>
            <span className="text-xl font-semibold">Statistiques</span>
            <span className="text-sm text-gray-400">Graphiques et évolution</span>
          </button>

          <button
            onClick={() => router.push("/estimator")}
            className="group flex flex-col items-center gap-4 rounded-2xl bg-gray-900 p-10 transition hover:bg-gray-800 hover:ring-2 hover:ring-orange-500/50"
          >
            <svg className="h-16 w-16 text-orange-500 transition group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 6.75V15m6-6v8.25m.503 3.498l4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 00-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0z" />
            </svg>
            <span className="text-xl font-semibold">Estimateur GPX</span>
            <span className="text-sm text-gray-400">Estimer un temps sur un parcours</span>
          </button>

          <button
            onClick={() => router.push("/sync")}
            className="group flex flex-col items-center gap-4 rounded-2xl bg-gray-900 p-10 transition hover:bg-gray-800 hover:ring-2 hover:ring-orange-500/50"
          >
            <svg className="h-16 w-16 text-orange-500 transition group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182M21.015 4.356v4.992" />
            </svg>
            <span className="text-xl font-semibold">Synchroniser</span>
            <span className="text-sm text-gray-400">Importer des activités depuis Strava</span>
          </button>

          <button
            onClick={() => router.push("/settings")}
            className="group flex flex-col items-center gap-4 rounded-2xl bg-gray-900 p-10 transition hover:bg-gray-800 hover:ring-2 hover:ring-orange-500/50"
          >
            <svg className="h-16 w-16 text-orange-500 transition group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 010 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 010-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span className="text-xl font-semibold">Paramètres</span>
            <span className="text-sm text-gray-400">Configurer l&apos;affichage des stats</span>
          </button>
        </div>
      </main>
    </div>
  );
}
