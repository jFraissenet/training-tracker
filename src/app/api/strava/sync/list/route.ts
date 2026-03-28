import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fetchAllActivities, StravaActivitySummary, RateLimits } from "@/lib/strava";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.stravaId || !session.accessToken) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { stravaId: session.stravaId },
    });
    if (!user) {
      return NextResponse.json({ error: "Utilisateur introuvable" }, { status: 404 });
    }

    const searchParams = request.nextUrl.searchParams;
    const after = searchParams.get("after");
    const before = searchParams.get("before");
    const sportType = searchParams.get("sport_type");
    const limit = searchParams.get("limit");

    let activities: StravaActivitySummary[];
    let rateLimits: RateLimits;

    try {
      const result = await fetchAllActivities(session.accessToken, {
        after: after ? Math.floor(new Date(after).getTime() / 1000) : undefined,
        before: before ? Math.floor(new Date(before).getTime() / 1000) : undefined,
      });
      activities = result.activities;
      rateLimits = result.rateLimits;
    } catch (err) {
      const message = String(err);
      if (message.includes("429") || message.includes("Rate limited")) {
        return NextResponse.json(
          { error: "Limite Strava atteinte. Réessayez dans quelques minutes.", rateLimited: true },
          { status: 429 }
        );
      }
      return NextResponse.json(
        { error: "Erreur Strava", details: message },
        { status: 500 }
      );
    }

    // Filter by sport type
    if (sportType) {
      activities = activities.filter((a) => a.sport_type === sportType);
    }

    // Limit results
    if (limit) {
      activities = activities.slice(0, parseInt(limit));
    }

    // Check which are already synced
    const stravaIds = activities.map((a) => BigInt(a.id));
    const existingActivities = stravaIds.length > 0
      ? await prisma.activity.findMany({
          where: { stravaId: { in: stravaIds }, userId: user.id },
          select: { stravaId: true, hasStreams: true },
        })
      : [];

    const syncedMap = new Map(
      existingActivities.map((a) => [a.stravaId.toString(), a.hasStreams])
    );

    const result = activities.map((a) => ({
      stravaId: a.id,
      name: a.name,
      sportType: a.sport_type,
      distance: a.distance,
      movingTime: a.moving_time,
      elapsedTime: a.elapsed_time,
      startDateLocal: a.start_date_local,
      totalElevationGain: a.total_elevation_gain,
      averageSpeed: a.average_speed,
      maxSpeed: a.max_speed,
      averageHeartrate: a.average_heartrate ?? null,
      maxHeartrate: a.max_heartrate ?? null,
      averageCadence: a.average_cadence ?? null,
      averageWatts: a.average_watts ?? null,
      calories: a.calories ?? null,
      alreadySynced: syncedMap.has(a.id.toString()),
      hasStreams: syncedMap.get(a.id.toString()) ?? false,
    }));

    return NextResponse.json({
      activities: result,
      total: result.length,
      rateLimits,
    });
  } catch (err) {
    console.error("List error:", err);
    return NextResponse.json(
      { error: "Erreur interne", details: String(err) },
      { status: 500 }
    );
  }
}
