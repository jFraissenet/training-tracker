"use client";

import { useSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function Home() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") {
      router.push("/dashboard");
    }
  }, [status, router]);

  if (status === "loading" || status === "authenticated") {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8">
      <div className="text-center">
        <h1 className="text-4xl font-bold">
          Training <span className="text-orange-500">Tracker</span>
        </h1>
        <p className="mt-3 text-gray-400">
          Connecte-toi avec Strava pour voir tes stats
        </p>
      </div>
      <button
        onClick={() => signIn("strava", { callbackUrl: "/dashboard" })}
        className="flex items-center gap-3 rounded-xl bg-[#FC4C02] px-8 py-4 text-lg font-semibold text-white shadow-lg transition hover:bg-[#e04400] hover:shadow-xl"
      >
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className="h-6 w-6"
        >
          <path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169" />
        </svg>
        Se connecter avec Strava
      </button>
    </div>
  );
}
