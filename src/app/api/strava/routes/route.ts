import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.stravaId || !session.accessToken) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }

    const allRoutes = [];
    let page = 1;

    while (true) {
      const res = await fetch(
        `https://www.strava.com/api/v3/athletes/${session.stravaId}/routes?page=${page}&per_page=100`,
        { headers: { Authorization: `Bearer ${session.accessToken}` } }
      );

      if (!res.ok) {
        if (res.status === 429) {
          return NextResponse.json({ error: "Limite Strava atteinte" }, { status: 429 });
        }
        return NextResponse.json({ error: `Strava error ${res.status}` }, { status: res.status });
      }

      // Parse as text first to preserve big IDs
      const text = await res.text();

      // Extract IDs as strings before JSON.parse corrupts them
      const idMap = new Map<number, string>();
      const idRegex = /"id"\s*:\s*(\d+)/g;
      let match;
      while ((match = idRegex.exec(text)) !== null) {
        const parsed = Number(match[1]);
        idMap.set(parsed, match[1]);
      }

      const routes = JSON.parse(text);
      for (const r of routes) {
        allRoutes.push({
          id: idMap.get(r.id) || String(r.id),
          name: r.name,
          description: r.description,
          distance: r.distance,
          elevationGain: r.elevation_gain,
          type: r.type === 1 ? "Ride" : "Run",
          starred: r.starred,
          createdAt: r.created_at,
        });
      }

      if (routes.length < 100) break;
      page++;
    }

    return NextResponse.json({ routes: allRoutes });
  } catch (err) {
    console.error("Routes error:", err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
