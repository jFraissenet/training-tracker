"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Accueil" },
  { href: "/activities", label: "Activités" },
  { href: "/stats", label: "Statistiques" },
  { href: "/estimator", label: "Estimateur" },
  { href: "/sync", label: "Synchroniser" },
  { href: "/settings", label: "Paramètres" },
];

export default function Header() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  if (status !== "authenticated" || !session) return null;
  if (pathname === "/") return null;

  return (
    <header className="border-b border-gray-800 bg-gray-900">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
        {/* Logo */}
        <button
          onClick={() => router.push("/dashboard")}
          className="text-xl font-bold transition hover:opacity-80"
        >
          Training <span className="text-orange-500">Tracker</span>
        </button>

        {/* Nav */}
        <nav className="hidden sm:flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <button
                key={item.href}
                onClick={() => router.push(item.href)}
                className={`rounded-lg px-3 py-1.5 text-sm transition ${
                  active
                    ? "bg-orange-500/15 text-orange-400 font-medium"
                    : "text-gray-400 hover:text-white hover:bg-gray-800"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* User */}
        <div className="flex items-center gap-3">
          {session.user?.image && (
            <img
              src={session.user.image}
              alt="Avatar"
              className="h-8 w-8 rounded-full border-2 border-orange-500"
            />
          )}
          <span className="hidden md:inline text-sm font-medium">{session.user?.name}</span>
          <button
            onClick={() => signOut({ callbackUrl: "/" })}
            className="rounded-lg bg-gray-700 px-3 py-1.5 text-xs transition hover:bg-gray-600"
          >
            Déconnexion
          </button>
        </div>
      </div>

      {/* Mobile nav */}
      <div className="sm:hidden border-t border-gray-800 px-4 py-2 flex gap-1 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <button
              key={item.href}
              onClick={() => router.push(item.href)}
              className={`rounded-lg px-3 py-1.5 text-xs whitespace-nowrap transition ${
                active
                  ? "bg-orange-500/15 text-orange-400 font-medium"
                  : "text-gray-400 hover:text-white hover:bg-gray-800"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
